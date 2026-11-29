// Colors the charts' way in the timeline's panel, the text color of a
// phase and an event, and the size of a mark (Nov 2026; Torry, of the
// parts of a timeline: "consistent with the way that we do it in the
// charts workspace", "more than just those pastel colors available by
// default", "the HSV and the swatch options like we do in the chart
// workspace", "if I change the color so that it's sufficiently dark, the
// text stays black", "change the length of the mark and the width of the
// mark", "the width of the line itself"; and of the panel as a whole:
// "when I click on a bar ... larger buttons like summary, direction,
// color ... I'm really looking for consistency here"). The panel is the
// charts' panel now: a color is the strip under a button (Color on an
// event, Fill on a phase or a band, Color on the timeline), a name's
// color is a row of its Label tab, and the picker stands under the strip
// for as long as the strip is a color.
//   (1) the standard twelve and the ninety-six shades are the engine's own
//       lists, read here from the engine's source, so the two cannot
//       drift apart unseen;
//   (2) a part's color is the strip of its Color button: the chip that
//       shows it, then colors one click away, 22px chips 25px apart; the
//       button wears the color in use; Applies to gives it to every event
//       in one undo step;
//   (3) the picker is docked under the strip with no click on the chip:
//       the square, hue, lightness and the hex, live while dragging, one
//       undo step; the chip sends the keyboard to the hex;
//   (4) its Swatches view: the standard twelve, twelve hues in eight
//       shades, and the recent colors the charts keep; a button that is
//       not a color takes the picker away, and the Color button brings it
//       back;
//   (5) a phase opens on its Fill with the picker there, and the picker
//       follows from one phase to the next; Applies to fills every phase;
//   (6) the name on a phase reads on its fill: the timeline's color on a
//       light fill, white on a dark one, or a color of its own, set on
//       the Label tab; for all text it is the timeline's own text color,
//       and the line keeps its color;
//   (7) an event's name takes a color of its own too, and a size, bold
//       and italics;
//   (8) a mark has a length and a width under Size, an event that repeats
//       has the width of its line under Line; blank, or Usual size, goes
//       back to the usual;
//   (9) the numbers under the axis have a color (Auto is the usual gray)
//       and a size; a phase has a corner;
//   (10) the table typed again keeps all of it; so does a saved project,
//       and the file that is exported draws the same;
//   (11) the timeline's own color and a hand-built band use the same strip;
//   (12) the card the other figure parts open is the same picker.
// CONTROL: on the page before the charts' panel (the form with a color
// row and a chip that opens the picker) case 2 is red at its first check,
// the Color button among an event's buttons, and the run stops there.
//
// Usage: node standalone/verify/layout-color-check.mjs
//        PS_PAGE=standalone/dist/pandion-plots.html node ... (single-file build)

import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

function loadPlaywright() {
    const bases = [];
    if (process.env.GB2_NODE_BASE) bases.push(process.env.GB2_NODE_BASE);
    bases.push(process.cwd(), new URL('.', import.meta.url).pathname, '/private/tmp', '/tmp');
    for (const b of bases) {
        try { return createRequire(path.join(b, 'x.js'))('playwright'); }
        catch { /* next shared dependency location */ }
    }
    console.error('playwright not found; cd /tmp && npm i playwright');
    process.exit(2);
}
const pw = loadPlaywright();
const HERE = new URL('.', import.meta.url).pathname;
const PAGE = 'file://' + (process.env.PS_PAGE
    ? path.resolve(process.env.PS_PAGE)
    : path.resolve(HERE, '..', 'index.html'));
let failures = 0;
function ok(cond, label) { if (cond) console.log('  ok  ' + label); else { console.log('  FAIL ' + label); failures++; } }

// The engine's own lists, from its source.
const engine = fs.readFileSync(path.resolve(HERE, '..', '..', 'inst', 'widget', 'graphbuilder2.js'), 'utf8');
function engineList(name) {
    const at = engine.indexOf('var ' + name + ' = [');
    if (at < 0) return [];
    // to the bracket that closes the list, nested lists included
    let depth = 0, end = -1;
    for (let i = engine.indexOf('[', at); i < engine.length; i++) {
        if (engine[i] === '[') depth++;
        else if (engine[i] === ']' && --depth === 0) { end = i; break; }
    }
    return (engine.slice(at, end).match(/#[0-9a-fA-F]{6}/g) || []).map(s => s.toLowerCase());
}
const ENGINE_STD = engineList('PICKER_PALETTE');
const ENGINE_HUES = engineList('PICKER_HUE_RAMPS');

const browser = await pw.chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('filechooser', () => {});
await page.addInitScript(() => { try { localStorage.setItem('psstandalone.coach.clickToEdit.v1', '1'); } catch (e) {} });
await page.goto(PAGE);
await page.waitForTimeout(700);
if (await page.locator('#ps-welcome').isVisible().catch(() => false)) {
    await page.click('#ps-welcome-sample');
    await page.waitForTimeout(1500);
}
await page.evaluate(() => { window.PS_SHELL.addLayout(); window.PS_SHELL.setWorkspace('layout'); });
await page.waitForTimeout(400);
const wait = ms => page.waitForTimeout(ms);
const items = () => page.evaluate(() => window.PS_SHELL.chart().items);
const item = async id => (await items()).find(i => i.id === id);
const depth = () => page.evaluate(() => window.PS_SHELL.layoutHistoryDepth());
const openPart = async (id, kind, idx) => {
    await page.evaluate(([id, kind, idx]) => window.PS_SHELL.selectTimelinePart(id, kind, idx), [id, kind, idx]);
    await wait(250);
};
// What is drawn for one entry of a timeline on the page.
const drawn = (id, role, idx) => page.evaluate(([id, role, idx]) => {
    const ns = Array.from(document.querySelectorAll('.ps-litem[data-item-id="' + id + '"] [data-role="' + role + '"]'))
        .filter(n => idx == null || n.getAttribute('data-idx') === String(idx));
    return ns.map(n => { const b = n.getBBox(); return { tag: n.tagName.toLowerCase(), fill: n.getAttribute('fill'),
        stroke: n.getAttribute('stroke'), sw: Number(n.getAttribute('stroke-width')), x: b.x, y: b.y, w: b.width, h: b.height,
        text: n.textContent }; });
}, [id, role, idx]);
const dock = () => page.evaluate(() => {
    const p = document.querySelector('.ps-cc-dock .ps-lcp');
    const open = !!p && p.getClientRects().length > 0;
    return { open, hex: open ? p.querySelector('.ps-lcp-hex').value : null,
             tab: open ? p.querySelector('[data-lcp-tab][aria-pressed="true"]').getAttribute('data-lcp-tab') : null,
             focused: document.activeElement ? document.activeElement.className : '' };
});
// A slider moved the way a hand moves it: every step is told, then it lands.
const slide = async (sel, values) => {
    for (const v of values) {
        await page.evaluate(([sel, v]) => {
            const n = document.querySelector(sel);
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(n, String(v));
            n.dispatchEvent(new Event('input', { bubbles: true }));
        }, [sel, v]);
        await wait(60);
    }
    await page.evaluate(sel => document.querySelector(sel).dispatchEvent(new Event('change', { bubbles: true })), sel);
    await wait(200);
};
const typeIn = async (sel, v) => { await page.fill(sel, String(v)); await page.dispatchEvent(sel, 'change'); await wait(250); };
async function addFromWizard(preset) {
    await page.evaluate(() => window.PS_SHELL.runCommand('insert-wizard'));
    await wait(300);
    await page.selectOption('#ps-wizard-form select', preset);
    await wait(400);
    const before = (await items()).map(i => i.id);
    await page.click('#ps-wizard-add');
    await wait(600);
    return (await items()).find(i => before.indexOf(i.id) === -1 && i.kind === 'timeline');
}

// The view of the panel: which tab and which button show (null on a page
// that has no such panel).
const panel = () => page.evaluate(() => window.PS_SHELL.timelinePanel ? window.PS_SHELL.timelinePanel() : null);
// A tab and a button of the panel, opened the way a person opens them.
const show = async (tab, chip) => {
    let v = await panel();
    if (tab && v && v.tab !== tab) { await page.click('#ps-ltl-part [data-gp-tab="' + tab + '"]'); await wait(220); }
    v = await panel();
    if (chip && v && v.chip !== chip) { await page.click('#ps-ltl-part [data-gp-chip="' + chip + '"]'); await wait(220); }
};
// Applies to: this one, or all of its kind.
const applyTo = async which => { await page.click('#ps-ltl-part [data-gp-scope="' + which + '"]'); await wait(220); };
const undo = async () => { await page.click('#ps-lundo'); await wait(300); };
// The color a button of the panel wears.
const wears = chip => page.evaluate(chip => {
    const n = document.querySelector('#ps-ltl-part .ps-gp-chip[data-gp-chip="' + chip + '"] .ps-gp-sw');
    return n ? n.style.background : null;
}, chip);
// One attribute of what is drawn for an entry.
const attrOf = (id, role, idx, attr) => page.evaluate(([id, role, idx, attr]) => {
    const ns = Array.from(document.querySelectorAll('.ps-litem[data-item-id="' + id + '"] [data-role="' + role + '"]'))
        .filter(n => idx == null || n.getAttribute('data-idx') === String(idx));
    return ns.length ? ns[0].getAttribute(attr) : null;
}, [id, role, idx, attr]);

console.log('case 1: the colors are the charts\' own');
ok(ENGINE_STD.length === 12 && ENGINE_HUES.length === 96, 'the engine\'s source gives twelve standard colors and ninety-six shades');
// Daily injections 5-18 (arrows under a bracket), Open field 19, Elevated
// plus maze 20, Tissue 22 (a triangle); Habituation, Baseline, Drug
// treatment, Testing.
const tl = await addFromWizard('pharmacology');
ok(tl && tl.plan && tl.plan.events.length === 4 && tl.plan.phases.length === 4, 'the pharmacology preset: four events, four phases');
await openPart(tl.id, 'event', 1);

console.log('case 2: a part\'s color is the strip of its Color button');
const hasButton = await page.evaluate(() => !!document.querySelector('#ps-ltl-part .ps-gp-chip[data-gp-chip="color"]'));
ok(hasButton, 'an event\'s panel has a Color button among its buttons (a form with a color row in it = control red)');
if (!hasButton) { await browser.close(); console.log('1 failure(s)'); process.exit(1); }
let v = await panel();
ok(v.kind === 'event' && v.tab === 'mark' && v.chip !== 'color' && !(await dock()).open &&
   await page.evaluate(() => !document.getElementById('ps-ltl-cc-cur')),
   'an event opens on its Mark tab; with a button that is not a color pressed there is no color row and no picker');
ok((await wears('color')) === 'rgb(34, 54, 77)', 'the Color button wears the mark\'s color');
await page.click('#ps-ltl-part [data-gp-chip="color"]');
await wait(250);
let row = await page.evaluate(() => {
    const cur = document.getElementById('ps-ltl-cc-cur'), quick = document.getElementById('ps-ltl-cc-quick');
    if (!cur || !quick) return null;
    const chips = Array.from(quick.querySelectorAll('.ps-cc-chip'));
    const r = chips.map(c => c.getBoundingClientRect());
    const cr = cur.getBoundingClientRect();
    const strip = cur.closest('.ps-gp-strip');
    return { cur: [Math.round(cr.width), Math.round(cr.height)], curBg: cur.style.background,
             n: chips.length, colors: chips.map(c => c.getAttribute('data-color')),
             size: [Math.round(r[0].width), Math.round(r[0].height)],
             pitch: Math.round((r[1].left - r[0].left) * 10) / 10,
             beside: r[0].left > cr.right && r[0].top < cr.bottom && r[0].bottom > cr.top,
             inStrip: !!strip && strip.getAttribute('data-gp-strip') === 'color',
             pressed: document.querySelector('#ps-ltl-part .ps-gp-chip[data-gp-chip="color"]').getAttribute('aria-pressed'),
             auto: !!quick.querySelector('[data-cc-auto]') && quick.firstElementChild.hasAttribute('data-cc-auto'),
             autoOn: quick.querySelector('[data-cc-auto]') ? quick.querySelector('[data-cc-auto]').getAttribute('aria-pressed') : null,
             pairs: document.querySelectorAll('#ps-ltl-part [data-cc-tab]').length,
             hooks: chips.every(c => c.getAttribute('data-ltl-ev') === 'ink'),
             names: chips.slice(0, 3).map(c => c.getAttribute('aria-label')),
             curName: cur.getAttribute('aria-label'),
             expanded: cur.hasAttribute('aria-expanded') };
});
ok(!!row && row.inStrip && row.pressed === 'true', 'pressed, the Color button shows one strip: the chip that shows the color and the colors beside it');
if (!row) { await browser.close(); console.log(failures + ' failure(s)'); process.exit(1); }
ok(row.cur.join() === '28,28' && row.curBg === 'rgb(34, 54, 77)' && row.beside,
   'the chip is 28px, shows the mark\'s color and the quick colors start beside it');
ok(row.n === 12 && row.colors.join() === ENGINE_STD.join(), 'beside it the charts\' standard twelve, in the charts\' order');
ok(row.size.join() === '22,22' && row.pitch === 25, 'the chips are the charts\' size: 22px, 25px apart centre to centre (' + row.size.join('x') + ', ' + row.pitch + ')');
ok(row.auto && row.autoOn === 'true', 'Auto leads the row and is on: the mark has the timeline\'s color');
ok(row.pairs === 0 && row.hooks && row.names.join() === 'Blue mark,Red mark,Orange mark',
   'the strip is one color (the name\'s color is on the Label tab), and every chip says its color and what it colors');
ok(/#22364d/.test(row.curName) && !/\b(\w+) \1\b/i.test(row.curName),
   'the big chip says the color in use, in words that do not repeat themselves ("' + row.curName + '")');
await page.click('#ps-ltl-part .ps-cc-chip[data-color="#e18e4c"]');
await wait(250);
let ev = (await item(tl.id)).plan.events[1];
let marks = await drawn(tl.id, 'lay-ev-mark', 1);
ok(ev.color === '#e18e4c' && marks.length === 1 && marks[0].stroke === '#e18e4c' &&
   await page.evaluate(() => document.querySelector('#ps-ltl-part .ps-cc-chip[data-color="#e18e4c"]').getAttribute('aria-pressed') === 'true' &&
       document.querySelector('#ps-ltl-part [data-cc-auto]').getAttribute('aria-pressed') === 'false' &&
       document.getElementById('ps-ltl-cc-cur').style.background === 'rgb(225, 142, 76)'),
   'one click colors the mark; the chip wears the border, Auto is off, the big chip shows orange');
ok((await wears('color')) === 'rgb(225, 142, 76)', 'and the Color button wears orange too');
await page.click('#ps-ltl-part [data-cc-auto]');
await wait(250);
ev = (await item(tl.id)).plan.events[1];
ok(ev.color === undefined && (await drawn(tl.id, 'lay-ev-mark', 1))[0].stroke === '#22364d' && (await wears('color')) === 'rgb(34, 54, 77)',
   'Auto gives the mark back to the timeline\'s color');
// Applies to: this event, or every event.
v = await panel();
ok(v.scope && v.scope.join('|') === 'Open field|All events' && !v.all, 'Applies to offers this event by its name, or all events');
const dAll = await depth();
await applyTo('all');
await page.click('#ps-ltl-part .ps-cc-chip[data-color="#597b2f"]');
await wait(250);
let evs = (await item(tl.id)).plan.events;
ok(evs.every(e => e.color === '#597b2f') && (await drawn(tl.id, 'lay-ev-mark', 3))[0].fill === '#597b2f' &&
   (await drawn(tl.id, 'lay-ev-mark', 1))[0].stroke === '#597b2f',
   'with all events, one click colors every mark green');
ok((await depth()) === dAll + 1, 'and that is one undo step');
await undo();
evs = (await item(tl.id)).plan.events;
ok(evs.every(e => e.color === undefined) && (await drawn(tl.id, 'lay-ev-mark', 3))[0].fill === '#22364d', 'undone once, every mark has the timeline\'s color again');
await applyTo('this');
await page.click('#ps-ltl-part .ps-cc-chip[data-color="#e18e4c"]');
await wait(250);
evs = (await item(tl.id)).plan.events;
ok(evs[1].color === '#e18e4c' && evs[0].color === undefined && evs[3].color === undefined, 'back on this event, a click colors Open field alone');
await page.click('#ps-ltl-part [data-cc-auto]');
await wait(250);

console.log('case 3: the picker is docked under the strip, in the panel');
let d = await dock();
ok(d.open && d.hex === '#22364d' && d.tab === 'hsv' && d.focused !== 'ps-lcp-hex' &&
   await page.evaluate(() => { const dk = document.getElementById('ps-ltl-cc-dock'), strip = document.querySelector('#ps-ltl-part .ps-gp-strip');
       const p = document.querySelector('.ps-cc-dock .ps-lcp');
       return !!dk && dk.contains(p) && p.getBoundingClientRect().top >= strip.getBoundingClientRect().bottom &&
              !document.getElementById('ps-ltl-cc-cur').hasAttribute('aria-expanded') &&
              (!document.getElementById('ps-lcolorpop') || document.getElementById('ps-lcolorpop').style.display !== 'block'); }),
   'with no click on the chip the picker stands under the strip, on the mark\'s color (no card over the figure, nothing to open or close)');
await page.click('#ps-ltl-cc-cur');
await wait(250);
d = await dock();
ok(d.open && d.focused === 'ps-lcp-hex', 'the chip sends the keyboard to the hex field of the picker, and the picker stays');
ok(await page.evaluate(() => { const p = document.querySelector('.ps-cc-dock .ps-lcp');
       const r = s => p.querySelector(s).getBoundingClientRect();
       return r('.ps-lcp-sv').height >= 100 && r('.ps-lcp-hue').height >= 24 && r('.ps-lcp-light').height >= 24 &&
              r('.ps-lcp-hue').top > r('.ps-lcp-sv').bottom && r('.ps-lcp-light').top >= r('.ps-lcp-hue').bottom &&
              p.querySelector('.ps-lcp-drop').getAttribute('aria-label') === 'Pick a color from the screen'; }),
   'HSV: the square, the hue strip, the lightness strip under it, the hex and the dropper');
const d0 = await depth();
await page.fill('.ps-cc-dock .ps-lcp-hex', '#2e8b57');
await wait(200);
ev = (await item(tl.id)).plan.events[1];
ok(ev.color === '#2e8b57' && (await drawn(tl.id, 'lay-ev-mark', 1))[0].stroke === '#2e8b57', 'a hex colors the mark as soon as it is whole');
const sv = await page.evaluate(() => { const r = document.querySelector('.ps-cc-dock .ps-lcp-sv').getBoundingClientRect();
    return { x: r.left + r.width * 0.25, y: r.top + r.height * 0.6, x2: r.left + r.width * 0.85, y2: r.top + r.height * 0.2 }; });
await page.mouse.move(sv.x, sv.y);
await page.mouse.down();
await page.mouse.move((sv.x + sv.x2) / 2, (sv.y + sv.y2) / 2, { steps: 4 });
const mid = (await item(tl.id)).plan.events[1].color;
const midWorn = await wears('color');
await page.mouse.move(sv.x2, sv.y2, { steps: 4 });
await page.mouse.up();
await wait(250);
const dragged = (await item(tl.id)).plan.events[1].color;
ok(mid !== '#2e8b57' && dragged !== mid && /^#[0-9a-f]{6}$/.test(dragged) &&
   (await drawn(tl.id, 'lay-ev-mark', 1))[0].stroke === dragged && (await dock()).hex === dragged,
   'the square recolors the mark while it is dragged, and the hex follows (' + mid + ', ' + dragged + ')');
const rgbOf = h => 'rgb(' + parseInt(h.slice(1, 3), 16) + ', ' + parseInt(h.slice(3, 5), 16) + ', ' + parseInt(h.slice(5, 7), 16) + ')';
ok(midWorn === rgbOf(mid) && (await wears('color')) === rgbOf(dragged), 'the Color button follows the drag as well');
await slide('.ps-cc-dock .ps-lcp-hue', [20, 12, 5]);
const hued = (await item(tl.id)).plan.events[1].color;
await slide('.ps-cc-dock .ps-lcp-light', [70, 80, 90]);
const lit = (await item(tl.id)).plan.events[1].color;
const lum = h => { const n = parseInt(h.slice(1), 16); return (n >> 16 & 255) + (n >> 8 & 255) + (n & 255); };
const redOf = h => parseInt(h.slice(1, 3), 16), greenOf = h => parseInt(h.slice(3, 5), 16), blueOf = h => parseInt(h.slice(5, 7), 16);
ok(hued !== dragged && redOf(hued) > greenOf(hued) && redOf(hued) > blueOf(hued), 'the hue strip turns it red (' + hued + ')');
ok(lum(lit) > lum(hued) && redOf(lit) >= greenOf(lit), 'the lightness strip takes it toward white and keeps the hue (' + lit + ')');
ok((await depth()) === d0 + 1, 'typing, the square and both strips are one undo step, the way a burst of nudges is');
await page.focus('.ps-cc-dock .ps-lcp-sv');
await page.keyboard.press('ArrowDown');
await page.keyboard.press('ArrowDown');
await wait(200);
ok(lum((await item(tl.id)).plan.events[1].color) < lum(lit), 'the arrow keys move the square too');

console.log('case 4: its Swatches view, and the buttons that are not a color');
await page.click('.ps-cc-dock [data-lcp-tab="swatches"]');
await wait(200);
let sw = await page.evaluate(() => {
    const p = document.querySelector('.ps-cc-dock .ps-lcp');
    const cells = s => Array.from(p.querySelectorAll(s + ' .ps-lcp-cell'));
    const hues = cells('.ps-lcp-hues'), r = hues.map(c => c.getBoundingClientRect());
    // The cells are in the page hue by hue. Where the picker is wide enough
    // a hue is a column (the first eight cells), where it is not a hue is
    // a row; either way the cells are 24px apart or more.
    const byCol = Math.abs(r[1].left - r[0].left) < 1;
    return { std: cells('.ps-lcp-std').map(c => c.getAttribute('data-color')),
             hues: hues.map(c => c.getAttribute('data-color')), byCol,
             near: Math.round((byCol ? r[1].top - r[0].top : r[1].left - r[0].left) * 10) / 10,
             far: Math.round((byCol ? r[8].left - r[0].left : r[8].top - r[0].top) * 10) / 10,
             width: Math.round(p.getBoundingClientRect().width), inPanel: p.getBoundingClientRect().right <= document.querySelector('#ps-ltl-part .ps-gp').getBoundingClientRect().right + 0.5,
             hexShown: p.querySelector('.ps-lcp-hex').getClientRects().length > 0,
             name: hues[10].getAttribute('aria-label'), kept: window.__gb2_pickerActiveTab };
});
ok(sw.std.join() === ENGINE_STD.join() && sw.hues.join() === ENGINE_HUES.join(),
   'the standard twelve and all ninety-six shades are the engine\'s own, in its order');
ok(sw.near >= 24 && sw.far >= 24 && sw.inPanel, 'a hue is a ' + (sw.byCol ? 'column, light at the top' : 'row, light at the left') +
   ', the swatches are 24px apart or more each way and stay inside the panel (' + sw.near + ' and ' + sw.far + ', picker ' + sw.width + 'px)');
ok(!sw.hexShown && sw.name === 'Pink, shade 3 of 8' && sw.kept === 'swatches', 'the hex steps aside here, every swatch has a name, and the view is the one the charts remember');
await page.click('.ps-cc-dock .ps-lcp-hues .ps-lcp-cell[data-color="#00796b"]');
await wait(250);
ok((await item(tl.id)).plan.events[1].color === '#00796b' &&
   await page.evaluate(() => document.querySelector('.ps-cc-dock .ps-lcp-cell[data-color="#00796b"]').getAttribute('aria-pressed') === 'true'),
   'a swatch colors the mark and is marked as the one in use');
await page.click('#ps-ltl-part [data-gp-chip="shape"]');
await wait(250);
ok(!(await dock()).open && await page.evaluate(() => !document.getElementById('ps-ltl-cc-cur') &&
       Array.isArray(window.__gb2_recentColors) && window.__gb2_recentColors[0] === '#00796b'),
   'the Shape button is not a color: the picker goes with the strip, and hands its color to the recent colors the charts keep');
await page.click('#ps-ltl-part [data-gp-chip="color"]');
await wait(250);
d = await dock();
ok(d.open && d.tab === 'swatches' && await page.evaluate(() => { const rec = document.querySelectorAll('.ps-cc-dock .ps-lcp-recent .ps-lcp-cell');
       return rec.length >= 1 && rec[0].getAttribute('data-color') === '#00796b' && rec[0].getClientRects().length > 0; }),
   'the Color button brings the picker back, in the view it had, with that color the first of the recent ones');
await page.click('.ps-cc-dock [data-lcp-tab="hsv"]');
await wait(200);
ok((await dock()).hex === '#00796b', 'back on HSV it shows the mark\'s teal');

console.log('case 5: a phase opens on its Fill, and the picker follows from phase to phase');
await openPart(tl.id, 'phase', 0);
v = await panel();
d = await dock();
ok(v.kind === 'phase' && v.tab === 'phase' && v.chip === 'fill' && d.open && d.hex === '#d9e6f7',
   'Habituation opens on its Fill button with the picker under the strip, on its light blue (no click on the chip)');
row = await page.evaluate(() => ({
    pairs: document.querySelectorAll('#ps-ltl-part [data-cc-tab]').length,
    buttons: Array.from(document.querySelectorAll('#ps-ltl-part .ps-gp-chip')).map(b => b.textContent.trim()),
    hooks: Array.from(document.querySelectorAll('#ps-ltl-cc-quick .ps-cc-chip')).every(c => c.getAttribute('data-ltl-ph') === 'fillto'),
    colors: Array.from(document.querySelectorAll('#ps-ltl-cc-quick .ps-cc-chip')).map(c => c.getAttribute('data-color')),
    lead: Array.from(document.querySelectorAll('#ps-ltl-cc-quick .ps-cc-lead')).map(c => c.getAttribute('aria-label')) }));
ok(row.pairs === 0 && row.hooks && row.buttons.indexOf('Fill') !== -1 && row.colors.length === 18 && row.colors.slice(6).join() === ENGINE_STD.join() &&
   row.lead.join() === 'Light blue fill,Light amber fill,Light green fill,Light red fill,Light violet fill,Light gray fill',
   'the Fill strip: the six light fills and then the standard twelve');
ok((await wears('fill')) === 'rgb(217, 230, 247)', 'the Fill button wears the phase\'s light blue');
await openPart(tl.id, 'phase', 1);
d = await dock();
ok(d.open && d.hex === '#fbe9c0' && (await wears('fill')) === 'rgb(251, 233, 192)', 'Baseline opened: the picker is still there and shows Baseline\'s amber');
await page.click('#ps-ltl-part [data-gp-chip="when"]');
await wait(250);
ok(!(await dock()).open && (await wears('fill')) === 'rgb(251, 233, 192)', 'When is not a color: the picker goes, and the Fill button still wears the amber');
await page.click('#ps-ltl-part [data-gp-chip="fill"]');
await wait(250);
d = await dock();
ok(d.open && d.hex === '#fbe9c0', 'the Fill button brings it back on the amber');
await openPart(tl.id, 'event', 1);
d = await dock();
ok(d.open && d.hex === '#00796b', 'on an event whose Color button is pressed the picker shows the mark\'s color');
// Applies to: every phase takes one fill, in one undo step.
await openPart(tl.id, 'phase', 0);
v = await panel();
ok(v.scope && v.scope.join('|') === 'Habituation|All phases', 'Applies to offers this phase by its name, or all phases');
const fills0 = (await item(tl.id)).plan.phases.map(p => p.fill);
const dPh = await depth();
await applyTo('all');
await page.click('#ps-ltl-part .ps-cc-chip[data-color="#5bb1ba"]');
await wait(250);
let phs = (await item(tl.id)).plan.phases;
ok(phs.every(p => p.fill === '#5bb1ba') && (await drawn(tl.id, 'lay-phase', 3))[0].fill === '#5bb1ba' && (await depth()) === dPh + 1,
   'with all phases, one click fills every phase teal, in one undo step');
await undo();
phs = (await item(tl.id)).plan.phases;
ok(phs.map(p => p.fill).join() === fills0.join() && (await drawn(tl.id, 'lay-phase', 3))[0].fill === fills0[3], 'undone once, each phase has its own fill again');
await applyTo('this');

console.log('case 6: the name on a phase reads on its fill');
let name = await drawn(tl.id, 'lay-phase-name', 2);
ok(name.length === 1 && name[0].text === 'Drug treatment' && name[0].fill === '#22364d', 'on its light fill, Drug treatment is written in the timeline\'s color');
await openPart(tl.id, 'phase', 2);
await show('phase', 'fill');
await page.click('#ps-ltl-part .ps-cc-chip[data-color="#32295e"]');
await wait(250);
name = await drawn(tl.id, 'lay-phase-name', 2);
ok((await item(tl.id)).plan.phases[2].fill === '#32295e' && (await drawn(tl.id, 'lay-phase', 2))[0].fill === '#32295e' && name[0].fill === '#ffffff',
   'filled dark violet, its name turns white by itself (it stayed dark before)');
await page.click('#ps-ltl-part [data-gp-tab="label"]');
await wait(250);
row = await page.evaluate(() => { const cur = document.getElementById('ps-ltl-cc-cur'), cr = cur.getBoundingClientRect();
    return { auto: document.querySelector('#ps-ltl-part [data-cc-auto]').getAttribute('aria-pressed'),
    cur: cur.style.background, curSize: Math.round(cr.width) + 'x' + Math.round(cr.height),
    inRow: !!cur.closest('.ps-gp-row'), rowWord: cur.closest('.ps-gp-row') ? cur.closest('.ps-gp-row').querySelector('.ps-gp-rl').textContent : '',
    n: document.querySelectorAll('#ps-ltl-cc-quick .ps-cc-chip').length,
    hooks: Array.from(document.querySelectorAll('#ps-ltl-cc-quick .ps-cc-chip')).every(c => c.getAttribute('data-ltl-ph') === 'textink'),
    nameBox: (document.querySelector('#ps-ltl-part [data-ltl-ph="name"]') || {}).value,
    name: document.querySelector('#ps-ltl-cc-quick .ps-cc-chip').getAttribute('aria-label') }; });
d = await dock();
ok(row.inRow && row.rowWord === 'Color' && row.nameBox === 'Drug treatment' && row.auto === 'true' && row.cur === 'rgb(255, 255, 255)' &&
   row.n === 12 && row.hooks && row.name === 'Blue text',
   'the Label tab: the name, then a Color row; Auto is on and the chip shows the white in use');
ok(row.curSize === '24x24' && d.open && d.hex === '#ffffff', 'the row\'s chip is 24px, and the picker stands under the rows on that white');
await page.click('#ps-ltl-part .ps-cc-chip[data-color="#faca59"]');
await wait(250);
name = await drawn(tl.id, 'lay-phase-name', 2);
ok((await item(tl.id)).plan.phases[2].text === '#faca59' && name[0].fill === '#faca59', 'a text color of its own: yellow on the violet');
let svg = (await page.evaluate(() => window.PS_SHELL.exportSource('white'))).svg;
ok(/<rect[^>]*fill="#32295e"/.test(svg) && /<text[^>]*fill="#faca59"[^>]*>Drug treatment</.test(svg), 'and the exported file draws the same fill and the same name');
await page.click('#ps-ltl-part [data-cc-auto]');
await wait(250);
ok((await item(tl.id)).plan.phases[2].text === undefined && (await drawn(tl.id, 'lay-phase-name', 2))[0].fill === '#ffffff', 'Auto takes it back to white');
// Applies to: all text. The timeline's names take the color; its line does not.
v = await panel();
ok(v.scope && v.scope.join('|') === 'This name|All text' && !v.all, 'on a name, Applies to offers this name or all text');
await page.click('#ps-ltl-part .ps-cc-chip[data-color="#d35a80"]');
await wait(250);
const dTx = await depth();
await applyTo('all');
row = await page.evaluate(() => ({ auto: document.querySelector('#ps-ltl-part [data-cc-auto]').getAttribute('aria-pressed'),
    cur: document.getElementById('ps-ltl-cc-cur').style.background }));
ok(row.auto === 'true' && row.cur === 'rgb(34, 54, 77)', 'for all text the row shows the timeline\'s text color: Auto, the timeline\'s own ink');
await page.click('#ps-ltl-part .ps-cc-chip[data-color="#902634"]');
await wait(250);
let it = await item(tl.id);
ok(it.textColor === '#902634' && it.color === '#22364d' && it.plan.phases[2].text === undefined &&
   (await drawn(tl.id, 'lay-ev-label', 1))[0].fill === '#902634' && (await drawn(tl.id, 'lay-ev-label', 3))[0].fill === '#902634',
   'one click writes every name in red: the timeline has a text color, and the pink Drug treatment had of its own is gone');
ok((await attrOf(tl.id, 'lay-axis-tick', null, 'stroke')) === '#22364d' && (await drawn(tl.id, 'lay-ev-mark', 3))[0].fill === '#22364d' &&
   (await drawn(tl.id, 'lay-phase-name', 0))[0].fill === '#902634',
   'the line and the marks keep the timeline\'s color; a name inside a light phase is red too');
ok((await depth()) === dTx + 1, 'and that is one undo step');
await page.click('#ps-ltl-part [data-cc-auto]');
await wait(250);
ok((await item(tl.id)).textColor === undefined && (await drawn(tl.id, 'lay-ev-label', 1))[0].fill === '#22364d', 'Auto, for all text, gives the names back to the timeline\'s color');
await undo();
await undo();
it = await item(tl.id);
ok(it.textColor === undefined && it.plan.phases[2].text === '#d35a80' && (await drawn(tl.id, 'lay-phase-name', 2))[0].fill === '#d35a80',
   'undone, Drug treatment has its own pink back');
await applyTo('this');
await page.click('#ps-ltl-part [data-cc-auto]');
await wait(250);
await page.click('#ps-ltl-part [data-gp-tab="phase"]');
await wait(250);
await show('phase', 'fill');
await page.click('#ps-ltl-part .ps-cc-chip[data-color="#faca59"]');
await wait(250);
ok((await drawn(tl.id, 'lay-phase-name', 2))[0].fill === '#22364d', 'and on a yellow fill, where the timeline\'s color reads, it is the timeline\'s color again');
// A name too long for its block stands above it, on the page: there Auto is
// the timeline's color whatever the fill.
await openPart(tl.id, 'phase', 1);
await show('label');
await typeIn('#ps-ltl-part [data-ltl-ph="name"]', 'Baseline recordings and handling');
await show('phase', 'fill');
await page.click('#ps-ltl-part .ps-cc-chip[data-color="#000000"]');
await wait(250);
let above = await drawn(tl.id, 'lay-phase-label', 1);
ok(above.length === 1 && above[0].fill === '#22364d' && (await drawn(tl.id, 'lay-phase-name', 1)).length === 0,
   'a name that stands above its block keeps the timeline\'s color over a black fill');

console.log('case 7: an event\'s name takes a color of its own, and a size, bold and italics');
await openPart(tl.id, 'event', 3);
await show('label');
ok(await page.evaluate(() => Array.from(document.querySelectorAll('#ps-ltl-cc-quick .ps-cc-chip')).every(c => c.getAttribute('data-ltl-ev') === 'textink') &&
       document.querySelector('#ps-ltl-part [data-cc-auto]').getAttribute('aria-pressed') === 'true') && (await dock()).hex === '#22364d',
   'Tissue\'s Label tab: its Color row is on Auto, the timeline\'s color');
await page.click('#ps-ltl-part .ps-cc-chip[data-color="#902634"]');
await wait(250);
let label = await drawn(tl.id, 'lay-ev-label', 3);
ok((await item(tl.id)).plan.events[3].text === '#902634' && label[0].text === 'Tissue' && label[0].fill === '#902634' &&
   (await drawn(tl.id, 'lay-ev-mark', 3))[0].fill === '#22364d', 'Tissue is written in red and its triangle keeps its own color');
await typeIn('#ps-ltl-part [data-gp-text="sizenum"]', '14');
await page.click('#ps-ltl-part [data-gp-text="bold"]');
await wait(200);
await page.click('#ps-ltl-part [data-gp-text="italic"]');
await wait(250);
ev = (await item(tl.id)).plan.events[3];
ok(ev.size === 14 && ev.bold === true && ev.italic === true && (await attrOf(tl.id, 'lay-ev-label', 3, 'font-size')) === '14' &&
   (await attrOf(tl.id, 'lay-ev-label', 3, 'font-weight')) === '600' && (await attrOf(tl.id, 'lay-ev-label', 3, 'font-style')) === 'italic' &&
   (await attrOf(tl.id, 'lay-ev-label', 1, 'font-size')) !== '14',
   'and in 14px bold italics, alone among the names');

console.log('case 8: a mark has a length and a width; a repeated event has the width of its line');
// Tissue is a triangle.
await show('mark', 'size');
const sizeRows = () => page.evaluate(() => Array.from(document.querySelectorAll('#ps-ltl-part [data-ltl-size]')).map(r => ({
    what: r.getAttribute('data-ltl-size'), shown: r.getClientRects().length > 0,
    label: r.querySelector('.ps-gp-pairlab') ? r.querySelector('.ps-gp-pairlab').textContent : '',
    v: r.querySelector('input[type="range"]').value, n: r.querySelector('input[type="number"]').value,
    ph: r.querySelector('input[type="number"]').placeholder })));
let rows = await sizeRows();
ok(rows.map(r => r.what + ':' + r.shown).join() === 'len:true,w:true' && rows[0].n === '' && rows[0].ph === rows[0].v &&
   await page.evaluate(() => !document.querySelector('#ps-ltl-part [data-gp-chip="line"]') && !(document.querySelector('.ps-cc-dock .ps-lcp') || { getClientRects: () => [] }).getClientRects().length),
   'the Size button of a single event: Length and Width, no Line button, no picker; the numbers are blank and say the usual size (' + rows[0].ph + ')');
let tri = (await drawn(tl.id, 'lay-ev-mark', 3))[0];
const d1 = await depth();
await slide('#ps-ltl-part [data-ltl-ev="len"]', [12, 18, 24]);
let tri2 = (await drawn(tl.id, 'lay-ev-mark', 3))[0];
ok((await item(tl.id)).plan.events[3].len === 24 && tri2.h > tri.h * 2 &&
   await page.evaluate(() => document.querySelector('#ps-ltl-part [data-ltl-ev="lennum"]').value === '24'),
   'the Length slider makes the triangle taller as it moves (' + tri.h.toFixed(1) + ' to ' + tri2.h.toFixed(1) + ' px)');
ok((await depth()) === d1 + 1, 'and the whole drag is one undo step');
await typeIn('#ps-ltl-part [data-ltl-ev="wnum"]', '30');
let tri3 = (await drawn(tl.id, 'lay-ev-mark', 3))[0];
ok((await item(tl.id)).plan.events[3].w === 30 && Math.abs(tri3.w - 30) < 0.6 && Math.abs(tri3.h - tri2.h) < 0.6, 'a typed width of 30 makes its base 30px wide and leaves its height');
await typeIn('#ps-ltl-part [data-ltl-ev="lennum"]', '');
await typeIn('#ps-ltl-part [data-ltl-ev="wnum"]', '');
ev = (await item(tl.id)).plan.events[3];
let tri4 = (await drawn(tl.id, 'lay-ev-mark', 3))[0];
ok(ev.len === undefined && ev.w === undefined && Math.abs(tri4.h - tri.h) < 0.1 && Math.abs(tri4.w - tri.w) < 0.1, 'blank goes back to the usual size, and nothing is kept in the plan');
await typeIn('#ps-ltl-part [data-ltl-ev="lennum"]', '16');
await typeIn('#ps-ltl-part [data-ltl-ev="wnum"]', '12');
// The field is left first, the way Tab leaves it, so that what was typed
// has landed before the steps are counted.
await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
await wait(200);
ev = (await item(tl.id)).plan.events[3];
const dU = await depth();
await page.click('#ps-ltl-part [data-ltl-ev="usual"]');
await wait(250);
ok(ev.len === 16 && ev.w === 12, 'a length of 16 and a width of 12, typed');
ev = (await item(tl.id)).plan.events[3];
tri4 = (await drawn(tl.id, 'lay-ev-mark', 3))[0];
ok(ev.len === undefined && ev.w === undefined && Math.abs(tri4.h - tri.h) < 0.1 && Math.abs(tri4.w - tri.w) < 0.1 && (await depth()) === dU + 1,
   'Usual size takes both back at once, in one undo step');
// A dot has one size; a width does not follow a change of mark.
await typeIn('#ps-ltl-part [data-ltl-ev="wnum"]', '20');
await show('mark', 'shape');
ok(await page.evaluate(() => { const bs = Array.from(document.querySelectorAll('#ps-ltl-part [data-ltl-ev="marker"]'));
       return bs.map(b => b.textContent.trim()).join() === 'Tick,Arrow,Triangle,Dot,Diamond' &&
              bs.filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.getAttribute('data-v')).join() === 'triangle'; }),
   'the Shape button: the five marks by picture and name, the triangle pressed');
await page.click('#ps-ltl-part [data-ltl-ev="marker"][data-v="dot"]');
await wait(250);
await show('mark', 'size');
rows = await sizeRows();
ok((await item(tl.id)).plan.events[3].w === undefined && rows[0].label === 'Size' && rows[0].shown && !rows[1].shown,
   'as a dot it has a Size and no Width, and the width it had as a triangle is gone');
await show('mark', 'shape');
await page.click('#ps-ltl-part [data-ltl-ev="marker"][data-v="tick"]');
await wait(250);
await show('mark', 'size');
await typeIn('#ps-ltl-part [data-ltl-ev="wnum"]', '4');
let tick = (await drawn(tl.id, 'lay-ev-mark', 3))[0];
ok(tick.tag === 'line' && tick.sw === 4 && (await sizeRows())[0].label === 'Length',
   'as a tick its width is the thickness of the line (4px)');
// Daily injections: arrows under a bracket.
await openPart(tl.id, 'event', 0);
await show('mark', 'line');
v = await panel();
let br = (await drawn(tl.id, 'lay-ev-bracket', 0))[0];
const tall0 = (await item(tl.id)).h;
let line = await page.evaluate(() => ({ presets: Array.from(document.querySelectorAll('#ps-ltl-part [data-ltl-ev="linewset"]')).map(b => b.getAttribute('data-v') + ':' + b.getAttribute('aria-pressed')),
    slider: !!document.querySelector('#ps-ltl-part [data-ltl-size="linew"] input[type="range"]'), n: document.querySelector('#ps-ltl-part [data-ltl-ev="linewnum"]').value }));
ok(v.chip === 'line' && br.sw === 1 && line.slider && line.n === '' && line.presets.join() === '0.5:false,1:true,1.5:false,2.5:false,4:false',
   'an event that repeats has a Line button as well: five widths to pick from, a slider and a number, and its bracket is 1px to begin with');
await page.click('#ps-ltl-part [data-ltl-ev="linewset"][data-v="2.5"]');
await wait(250);
br = (await drawn(tl.id, 'lay-ev-bracket', 0))[0];
ok((await item(tl.id)).plan.events[0].lineW === 2.5 && br.sw === 2.5 &&
   await page.evaluate(() => document.querySelector('#ps-ltl-part [data-ltl-ev="linewset"][data-v="2.5"]').getAttribute('aria-pressed') === 'true' &&
       document.querySelector('#ps-ltl-part [data-ltl-ev="linewnum"]').value === '2.5'),
   'one of the five makes the bracket 2.5px, and the number says so');
await slide('#ps-ltl-part [data-ltl-ev="linew"]', [2, 3]);
br = (await drawn(tl.id, 'lay-ev-bracket', 0))[0];
ok((await item(tl.id)).plan.events[0].lineW === 3 && br.sw === 3, 'the slider makes the bracket 3px thick');
await show('mark', 'size');
await typeIn('#ps-ltl-part [data-ltl-ev="wnum"]', '3');
await typeIn('#ps-ltl-part [data-ltl-ev="lennum"]', '20');
let arrows = await drawn(tl.id, 'lay-ev-mark', 0);
let stems = arrows.filter(m => m.tag === 'line'), heads = arrows.filter(m => m.tag === 'polygon');
ok(stems.length === 14 && heads.length === 14 && stems.every(s => s.sw === 3) && heads.every(h => h.w >= 9),
   'every arrow of the run takes the width: a 3px stem and a head to match');
br = (await drawn(tl.id, 'lay-ev-bracket', 0))[0];
ok(br.y + br.h <= Math.min.apply(null, stems.map(s => s.y)) + 4.5 && (await item(tl.id)).h >= tall0 + 10,
   'and its bracket and name stand clear of the longer arrows: the timeline is ' + ((await item(tl.id)).h - tall0) + 'px taller');
svg = (await page.evaluate(() => window.PS_SHELL.exportSource('white'))).svg;
ok((svg.match(/stroke-width="3"/g) || []).length >= 15, 'the exported file draws the same widths');

console.log('case 9: the numbers under the axis have a color and a size, and a phase has a corner');
await openPart(tl.id, 'axis', -1);
await show('numbers');
row = await page.evaluate(() => { const quick = document.getElementById('ps-ltl-cc-quick'), cur = document.getElementById('ps-ltl-cc-cur');
    if (!quick || !cur) return null;
    const chips = Array.from(quick.querySelectorAll('.ps-cc-chip'));
    return { n: chips.length, hooks: chips.every(c => c.getAttribute('data-ltl-ax') === 'numink'),
             lead: Array.from(quick.querySelectorAll('.ps-cc-lead')).map(c => c.getAttribute('aria-label')),
             auto: quick.querySelector('[data-cc-auto]') ? quick.querySelector('[data-cc-auto]').getAttribute('aria-pressed') : null,
             pressed: chips.filter(c => c.getAttribute('aria-pressed') === 'true').length, cur: cur.style.background }; });
d = await dock();
ok(row && row.n === 15 && row.hooks && row.lead.join() === 'Ink numbers,Muted numbers,Faint numbers' && row.auto === 'true' && row.pressed === 0 &&
   row.cur === 'rgb(95, 111, 128)' && d.open && d.hex === '#5f6f80',
   'the Numbers tab of the axis: a Color row with the three inks and the standard twelve; Auto is on, the usual gray');
await page.click('#ps-ltl-part .ps-cc-chip[data-color="#902634"]');
await wait(250);
ok((await item(tl.id)).plan.axis.numColor === '#902634' && (await attrOf(tl.id, 'lay-axis-label', null, 'fill')) === '#902634' &&
   (await attrOf(tl.id, 'lay-axis-tick', null, 'stroke')) === '#22364d',
   'a click writes the numbers in red and leaves the line');
await page.click('#ps-ltl-part [data-cc-auto]');
await wait(250);
ok((await item(tl.id)).plan.axis.numColor === undefined && (await attrOf(tl.id, 'lay-axis-label', null, 'fill')) === '#5f6f80', 'Auto takes them back to the gray');
await page.click('#ps-ltl-part .ps-cc-chip[data-color="#902634"]');
await wait(250);
const numFs0 = await attrOf(tl.id, 'lay-axis-label', null, 'font-size');
await typeIn('#ps-ltl-part [data-ltl-ax="numsizenum"]', '13');
ok((await item(tl.id)).plan.axis.numSize === 13 && numFs0 !== '13' && (await attrOf(tl.id, 'lay-axis-label', null, 'font-size')) === '13',
   'and a typed size makes them 13px (they were ' + numFs0 + ')');
await openPart(tl.id, 'phase', 0);
await show('phase', 'corner');
const rx0 = await attrOf(tl.id, 'lay-phase', 0, 'rx');
await typeIn('#ps-ltl-part [data-ltl-ph="cornernum"]', '40');
const rx1 = await attrOf(tl.id, 'lay-phase', 0, 'rx');
ok((await item(tl.id)).plan.phases[0].corner === 40 && Number(rx1) > Number(rx0) * 2 && (await attrOf(tl.id, 'lay-phase', 1, 'rx')) === rx0,
   'a phase\'s Corner button: 40 percent of its height rounds Habituation alone (rx ' + rx0 + ' to ' + rx1 + ')');

console.log('case 10: the table typed again keeps it, and so does a saved project');
const before9 = (await item(tl.id)).plan;
await openPart(tl.id, null);
await show('timeline', 'table');
await page.click('#ps-ltl-edit-table');
await wait(400);
await page.click('#ps-wizard-add');
await wait(500);
const after9 = (await item(tl.id)).plan;
ok(after9.events[0].len === 20 && after9.events[0].w === 3 && after9.events[0].lineW === 3 &&
   after9.events[3].text === '#902634' && after9.events[3].w === 4 && after9.events.length === before9.events.length,
   'Edit as a table, then Update: the sizes of the marks and the color of a name are still there');
ok(after9.events[3].size === 14 && after9.events[3].bold === true && after9.events[3].italic === true &&
   (await attrOf(tl.id, 'lay-ev-label', 3, 'font-size')) === '14' && (await attrOf(tl.id, 'lay-ev-label', 3, 'font-style')) === 'italic',
   'so are the size, the bold and the italics of Tissue\'s name');
ok(after9.phases[0].corner === 40 && (await attrOf(tl.id, 'lay-phase', 0, 'rx')) === rx1 && after9.phases.length === before9.phases.length,
   'so is the corner of Habituation');
ok(after9.axis.numSize === 13 && after9.axis.numColor === '#902634' && (await attrOf(tl.id, 'lay-axis-label', null, 'fill')) === '#902634' &&
   (await attrOf(tl.id, 'lay-axis-label', null, 'font-size')) === '13',
   'and so are the size and the color of the numbers');
const text = await page.evaluate(() => window.PS_SHELL.projectText());
ok(/"lineW":\s*3\b/.test(text) && /"len":\s*20\b/.test(text) && /"corner":\s*40\b/.test(text) && /"numSize":\s*13\b/.test(text) &&
   /"italic":\s*true/.test(text) && text.indexOf('ps-lcp') === -1,
   'a saved project holds the sizes, the corner and the looks of the names, and nothing about the picker');
svg = (await page.evaluate(() => window.PS_SHELL.exportSource('white'))).svg;
ok(/<text[^>]*font-style="italic"[^>]*>Tissue</.test(svg) && new RegExp('<rect[^>]*rx="' + rx1 + '"').test(svg) &&
   /<text[^>]*fill="#902634"[^>]*font-size="13"/.test(svg),
   'and the exported file draws the italics, the corner and the red numbers');

console.log('case 11: the timeline\'s own color and a hand-built band use the same strip');
await show('timeline', 'color');
row = await page.evaluate(() => {
    const quick = document.getElementById('ps-ltl-tlcc-quick'), cur = document.getElementById('ps-ltl-tlcc-cur');
    if (!quick || !cur) return null;
    const p = document.querySelector('.ps-cc-dock .ps-lcp');
    return { colors: Array.from(quick.querySelectorAll('.ps-cc-chip')).map(c => c.getAttribute('data-color')),
             lead: Array.from(quick.querySelectorAll('.ps-cc-lead')).map(c => c.getAttribute('aria-label')),
             shown: cur.getClientRects().length > 0, host: !!cur.closest('#ps-ltl-cc'), inStrip: !!cur.closest('.ps-gp-strip'),
             hooks: Array.from(quick.querySelectorAll('.ps-cc-chip')).every(c => c.hasAttribute('data-ltl-color')),
             docked: !!p && p.getClientRects().length > 0 && !!p.closest('#ps-ltl-tlcc-dock'), hex: p ? p.querySelector('.ps-lcp-hex').value : null,
             curName: cur.getAttribute('aria-label'),
             pressed: Array.from(quick.querySelectorAll('[aria-pressed="true"]')).map(c => c.getAttribute('data-color')) };
});
ok(row && row.shown && row.host && row.inStrip && row.hooks && row.colors.length === 15 && row.colors.slice(3).join() === ENGINE_STD.join() &&
   row.lead.join() === 'Ink timeline,Muted timeline,Faint timeline' && row.pressed.join() === '#22364d',
   'the whole timeline\'s Color button: its three inks, then the standard twelve, the ink in use marked');
ok(row && row.docked && row.hex === '#22364d' && (await wears('color')) === 'rgb(34, 54, 77)', 'the picker is docked under it on the ink, and the Color button wears the ink');
ok(row && /#22364d/.test(row.curName) && !/\b(\w+) \1\b/i.test(row.curName), 'its big chip says the color in words that do not repeat themselves ("' + (row ? row.curName : '') + '")');
await page.click('#ps-ltl-tlcc-quick .ps-cc-chip[data-color="#2d5c94"]');
await wait(250);
ok((await item(tl.id)).color === '#2d5c94' && (await drawn(tl.id, 'lay-ev-label', 1))[0].fill === '#2d5c94' &&
   (await drawn(tl.id, 'lay-ev-label', 3))[0].fill === '#902634' && (await wears('color')) === 'rgb(45, 92, 148)',
   'blue recolors the line and every name with no color of its own, and leaves the red Tissue alone');
await page.evaluate(() => window.PS_SHELL.runCommand('insert-timeline'));
await wait(400);
const free = (await items()).find(i => i.kind === 'timeline' && !i.plan);
await show('timeline', 'add');
await page.click('#ps-ltl-add-band');
await wait(300);
await show('band', 'fill');
row = await page.evaluate(() => ({ part: window.PS_SHELL.timelinePart(),
    colors: Array.from(document.querySelectorAll('#ps-ltl-cc-quick .ps-cc-chip')).map(c => c.getAttribute('data-color')),
    hooks: Array.from(document.querySelectorAll('#ps-ltl-cc-quick .ps-cc-chip')).every(c => c.getAttribute('data-ltl-band') === 'fillto'),
    lead: (document.querySelector('#ps-ltl-cc-quick .ps-cc-lead') || { getAttribute: () => '' }).getAttribute('aria-label'),
    pairs: document.querySelectorAll('#ps-ltl-part [data-cc-tab]').length,
    strip: (document.querySelector('#ps-ltl-part .ps-gp-strip') || { getAttribute: () => '' }).getAttribute('data-gp-strip') }));
d = await dock();
ok(row.part && row.part.kind === 'band' && row.colors.length === 18 && row.hooks && row.pairs === 0 && row.strip === 'fill' &&
   row.lead === 'Pale blue fill' && d.open && d.hex === '#e8f0fb',
   'a band of a hand-built timeline: its Fill button, six pale fills and the standard twelve, the picker on its pale blue');
await page.click('#ps-ltl-part .ps-cc-chip[data-color="#5bb1ba"]');
await wait(250);
ok((await item(free.id)).bands[0].fill === '#5bb1ba' && (await drawn(free.id, 'lay-band', 0))[0].fill === '#5bb1ba' &&
   (await wears('fill')) === 'rgb(91, 177, 186)', 'one click fills it teal, and the Fill button wears the teal');
await page.evaluate(ids => window.PS_SHELL.selectLayoutItems(ids), [tl.id, free.id]);
await wait(250);
v = await panel();
ok(v && v.kind === 'many' && await page.evaluate(() => document.getElementById('ps-ltl-title').textContent === '2 timelines'),
   'two timelines selected: one panel for the look they share');
await show(null, 'color');
ok(await page.evaluate(() => { const c = document.getElementById('ps-ltl-tlcc-cur');
       const sw = document.querySelector('#ps-ltl-part .ps-gp-chip[data-gp-chip="color"] .ps-gp-sw');
       return !!c && c.classList.contains('ps-cc-mixed') && /mixed/.test(c.getAttribute('aria-label')) && sw.classList.contains('ps-gp-sw-mixed') &&
              document.querySelectorAll('#ps-ltl-tlcc-quick [aria-pressed="true"]').length === 0; }),
   'of different colors: the chip says mixed, the Color button shows no one color, and no color is marked');
await page.click('#ps-ltl-tlcc-quick .ps-cc-chip[data-color="#5f6f80"]');
await wait(250);
ok((await item(tl.id)).color === '#5f6f80' && (await item(free.id)).color === '#5f6f80' && (await wears('color')) === 'rgb(95, 111, 128)',
   'and one click gives both the same');

console.log('case 12: the card the other figure parts open is the same picker');
await page.evaluate(() => window.PS_SHELL.runCommand('insert-box'));
await wait(400);
await page.click('#ps-lbox-fillcustom');
await wait(300);
let card = await page.evaluate(() => { const p = document.getElementById('ps-lcolorpop');
    if (!p || p.style.display !== 'block') return null;
    const r = p.getBoundingClientRect();
    return { tabs: Array.from(p.querySelectorAll('[data-lcp-tab]')).map(b => b.textContent).join(),
             light: !!p.querySelector('.ps-lcp-light'), drop: !!p.querySelector('.ps-lcp-drop'), done: !!p.querySelector('.ps-lcp-done'),
             focused: document.activeElement.className, inWindow: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight }; });
ok(card && card.tabs === 'HSV,Swatches' && card.light && card.drop && card.done && card.focused === 'ps-lcp-hex' && card.inWindow,
   'a box\'s dashed chip opens a card with HSV and Swatches, lightness, the dropper and Done, inside the window');
await page.click('#ps-lcolorpop [data-lcp-tab="swatches"]');
await wait(200);
ok(await page.evaluate(() => { const p = document.getElementById('ps-lcolorpop'), c = Array.from(p.querySelectorAll('.ps-lcp-hues .ps-lcp-cell'));
       const r = c.map(x => x.getBoundingClientRect());
       return c.length === 96 && r[1].top - r[0].top >= 24 && r[8].left - r[0].left >= 24 &&
              p.querySelector('.ps-lcp-recent .ps-lcp-cell[data-color="#00796b"]') !== null; }),
   'its swatches are 24px apart too, and the color picked on the timeline is among its recent ones');
await page.click('#ps-lcolorpop .ps-lcp-hues .ps-lcp-cell[data-color="#fff9c4"]');
await wait(250);
ok((await items()).find(i => i.kind === 'box').fill === '#fff9c4', 'a swatch fills the box');
await page.click('#ps-lcolorpop [data-lcp-tab="hsv"]');
await page.click('#ps-lcolorpop .ps-lcp-done');
await wait(200);
ok(await page.evaluate(() => document.getElementById('ps-lcolorpop').style.display === 'none' && window.__gb2_pickerActiveTab === 'hsv'), 'Done closes it');

ok(errors.length === 0, 'no page errors' + (errors.length ? ' (' + errors[0] + ')' : ''));
await browser.close();
if (failures) { console.log(failures + ' failure(s)'); process.exit(1); }
console.log('layout-color-check: PASS');
