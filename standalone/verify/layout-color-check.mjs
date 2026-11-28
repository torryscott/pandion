// Colors the charts' way in the Layouts side panel, the text color of a
// phase and an event, and the size of a mark (Nov 2026; Torry, of the
// parts of a timeline: "consistent with the way that we do it in the
// charts workspace", "more than just those pastel colors available by
// default", "the HSV and the swatch options like we do in the chart
// workspace", "if I change the color so that it's sufficiently dark, the
// text stays black", "change the length of the mark and the width of the
// mark", "the width of the line itself").
//   (1) the standard twelve and the ninety-six shades are the engine's own
//       lists, read here from the engine's source, so the two cannot
//       drift apart unseen;
//   (2) a part's color is a row the charts' way: the chip that shows it,
//       then colors one click away, 22px chips 25px apart;
//   (3) the chip opens the picker under the row, in the panel: the square,
//       hue, lightness and the hex, live while dragging, one undo step;
//   (4) its Swatches view: the standard twelve, twelve hues in eight
//       shades, and the recent colors the charts keep;
//   (5) the picker stays open from one phase to the next and follows the
//       phase; it is not open on an event because of that;
//   (6) the name on a phase reads on its fill: the timeline's color on a
//       light fill, white on a dark one, or a color of its own;
//   (7) an event's name takes a color of its own too;
//   (8) a mark has a length and a width, an event that repeats has the
//       width of its line; blank goes back to the usual size;
//   (9) the table typed again keeps all of it; so does a saved project,
//       and the file that is exported draws the same;
//   (10) the timeline's own color and a hand-built band use the same row;
//   (11) the card the other figure parts open is the same picker.
// CONTROL: on the page before this work case 2 is red at its first check
// (the color row is six small swatches and a dashed chip) and the run
// stops at the chip that opens the picker, which that page does not have.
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

console.log('case 1: the colors are the charts\' own');
ok(ENGINE_STD.length === 12 && ENGINE_HUES.length === 96, 'the engine\'s source gives twelve standard colors and ninety-six shades');
// Daily injections 5-18 (arrows under a bracket), Open field 19, Elevated
// plus maze 20, Tissue 22 (a triangle); Habituation, Baseline, Drug
// treatment, Testing.
const tl = await addFromWizard('pharmacology');
ok(tl && tl.plan && tl.plan.events.length === 4 && tl.plan.phases.length === 4, 'the pharmacology preset: four events, four phases');
await openPart(tl.id, 'event', 1);

console.log('case 2: a part\'s color is a row the charts\' way');
let row = await page.evaluate(() => {
    const cur = document.getElementById('ps-ltl-cc-cur'), quick = document.getElementById('ps-ltl-cc-quick');
    if (!cur || !quick) return null;
    const chips = Array.from(quick.querySelectorAll('.ps-cc-chip'));
    const r = chips.map(c => c.getBoundingClientRect());
    const cr = cur.getBoundingClientRect();
    return { cur: [Math.round(cr.width), Math.round(cr.height)], curBg: cur.style.background,
             n: chips.length, colors: chips.map(c => c.getAttribute('data-color')),
             size: [Math.round(r[0].width), Math.round(r[0].height)],
             pitch: Math.round((r[1].left - r[0].left) * 10) / 10,
             sameLine: Math.abs(r[0].top - cr.top) < 8 && r[0].left > cr.right,
             auto: !!quick.querySelector('[data-cc-auto]') && quick.firstElementChild.hasAttribute('data-cc-auto'),
             autoOn: (quick.querySelector('[data-cc-auto]') || {}).getAttribute ? quick.querySelector('[data-cc-auto]').getAttribute('aria-pressed') : null,
             tabs: Array.from(document.querySelectorAll('#ps-ltl-part [data-cc-tab]')).map(b => b.textContent + ':' + b.getAttribute('aria-pressed')),
             names: chips.slice(0, 3).map(c => c.getAttribute('aria-label')),
             expanded: cur.getAttribute('aria-expanded') };
});
ok(!!row, 'the color row is the chip that shows the color and the colors beside it (six small swatches and a dashed chip = control red)');
if (!row) { await browser.close(); console.log('1 failure(s)'); process.exit(1); }
ok(row.cur.join() === '28,28' && row.curBg === 'rgb(34, 54, 77)' && row.sameLine,
   'the chip is 28px, shows the mark\'s color and the quick colors start on its line');
ok(row.n === 12 && row.colors.join() === ENGINE_STD.join(), 'beside it the charts\' standard twelve, in the charts\' order');
ok(row.size.join() === '22,22' && row.pitch === 25, 'the chips are the charts\' size: 22px, 25px apart centre to centre (' + row.size.join('x') + ', ' + row.pitch + ')');
ok(row.auto && row.autoOn === 'true', 'Auto leads the row and is on: the mark has the timeline\'s color');
ok(row.tabs.join() === 'Mark:true,Text:false' && row.names.join() === 'Blue mark,Red mark,Orange mark',
   'an event has two colors, Mark and Text, and every chip says its color and what it colors');
ok(row.expanded === 'false' && !(await dock()).open, 'the picker is not open until asked for');
await page.click('#ps-ltl-part .ps-cc-chip[data-color="#e18e4c"]');
await wait(250);
let ev = (await item(tl.id)).plan.events[1];
let marks = await drawn(tl.id, 'lay-ev-mark', 1);
ok(ev.color === '#e18e4c' && marks.length === 1 && marks[0].stroke === '#e18e4c' &&
   await page.evaluate(() => document.querySelector('#ps-ltl-part .ps-cc-chip[data-color="#e18e4c"]').getAttribute('aria-pressed') === 'true' &&
       document.querySelector('#ps-ltl-part [data-cc-auto]').getAttribute('aria-pressed') === 'false' &&
       document.getElementById('ps-ltl-cc-cur').style.background === 'rgb(225, 142, 76)'),
   'one click colors the mark; the chip wears the border, Auto is off, the big chip shows orange');
await page.click('#ps-ltl-part [data-cc-auto]');
await wait(250);
ev = (await item(tl.id)).plan.events[1];
ok(ev.color === undefined && (await drawn(tl.id, 'lay-ev-mark', 1))[0].stroke === '#22364d', 'Auto gives the mark back to the timeline\'s color');

console.log('case 3: the chip opens the picker under the row, in the panel');
await page.click('#ps-ltl-cc-cur');
await wait(300);
let d = await dock();
ok(d.open && d.hex === '#22364d' && d.tab === 'hsv' && d.focused === 'ps-lcp-hex' &&
   await page.evaluate(() => document.getElementById('ps-ltl-cc-cur').getAttribute('aria-expanded') === 'true' &&
       document.getElementById('ps-ltl-cc-dock').contains(document.querySelector('.ps-cc-dock .ps-lcp')) &&
       (!document.getElementById('ps-lcolorpop') || document.getElementById('ps-lcolorpop').style.display !== 'block')),
   'the picker is in the panel under the row, on the mark\'s color, the hex field ready (no card over the figure)');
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
await page.mouse.move(sv.x2, sv.y2, { steps: 4 });
await page.mouse.up();
await wait(250);
const dragged = (await item(tl.id)).plan.events[1].color;
ok(mid !== '#2e8b57' && dragged !== mid && /^#[0-9a-f]{6}$/.test(dragged) &&
   (await drawn(tl.id, 'lay-ev-mark', 1))[0].stroke === dragged && (await dock()).hex === dragged,
   'the square recolors the mark while it is dragged, and the hex follows (' + mid + ', ' + dragged + ')');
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

console.log('case 4: its Swatches view');
await page.click('.ps-cc-dock [data-lcp-tab="swatches"]');
await wait(200);
let sw = await page.evaluate(() => {
    const p = document.querySelector('.ps-cc-dock .ps-lcp');
    const cells = s => Array.from(p.querySelectorAll(s + ' .ps-lcp-cell'));
    const hues = cells('.ps-lcp-hues'), r = hues.map(c => c.getBoundingClientRect());
    // The cells are in the page hue by hue; the first column is the first
    // eight, and the second column starts at the ninth.
    return { std: cells('.ps-lcp-std').map(c => c.getAttribute('data-color')),
             hues: hues.map(c => c.getAttribute('data-color')),
             down: Math.round((r[1].top - r[0].top) * 10) / 10, across: Math.round((r[8].left - r[0].left) * 10) / 10,
             sameCol: Math.abs(r[1].left - r[0].left) < 1, hexShown: p.querySelector('.ps-lcp-hex').getClientRects().length > 0,
             name: hues[10].getAttribute('aria-label'), kept: window.__gb2_pickerActiveTab };
});
ok(sw.std.join() === ENGINE_STD.join() && sw.hues.join() === ENGINE_HUES.join(),
   'the standard twelve and all ninety-six shades are the engine\'s own, in its order');
ok(sw.sameCol && sw.down >= 24 && sw.across >= 24, 'a hue is a column, light at the top, and the swatches are 24px apart or more each way (' + sw.down + ' down, ' + sw.across + ' across)');
ok(!sw.hexShown && sw.name === 'Pink, shade 3 of 8' && sw.kept === 'swatches', 'the hex steps aside here, every swatch has a name, and the view is the one the charts remember');
await page.click('.ps-cc-dock .ps-lcp-hues .ps-lcp-cell[data-color="#00796b"]');
await wait(250);
ok((await item(tl.id)).plan.events[1].color === '#00796b' &&
   await page.evaluate(() => document.querySelector('.ps-cc-dock .ps-lcp-cell[data-color="#00796b"]').getAttribute('aria-pressed') === 'true'),
   'a swatch colors the mark and is marked as the one in use');
await page.click('#ps-ltl-cc-cur');
await wait(250);
ok(!(await dock()).open && await page.evaluate(() => Array.isArray(window.__gb2_recentColors) && window.__gb2_recentColors[0] === '#00796b'),
   'closed, the picker hands its color to the recent colors the charts keep');
await page.click('#ps-ltl-cc-cur');
await wait(250);
ok(await page.evaluate(() => { const rec = document.querySelectorAll('.ps-cc-dock .ps-lcp-recent .ps-lcp-cell');
       return rec.length >= 1 && rec[0].getAttribute('data-color') === '#00796b' && rec[0].getClientRects().length > 0; }),
   'and it is the first of the recent colors when the picker opens again');
await page.click('.ps-cc-dock [data-lcp-tab="hsv"]');
await page.click('#ps-ltl-cc-cur');
await wait(200);

console.log('case 5: the picker stays open from one phase to the next');
await openPart(tl.id, 'phase', 0);
ok(!(await dock()).open, 'it was opened on an event: a phase does not open it');
row = await page.evaluate(() => ({
    tabs: Array.from(document.querySelectorAll('#ps-ltl-part [data-cc-tab]')).map(b => b.textContent + ':' + b.getAttribute('aria-pressed')),
    colors: Array.from(document.querySelectorAll('#ps-ltl-cc-quick .ps-cc-chip')).map(c => c.getAttribute('data-color')),
    lead: Array.from(document.querySelectorAll('#ps-ltl-cc-quick .ps-cc-lead')).map(c => c.getAttribute('aria-label')) }));
ok(row.tabs.join() === 'Fill:true,Text:false' && row.colors.length === 18 && row.colors.slice(6).join() === ENGINE_STD.join() &&
   row.lead.join() === 'Light blue fill,Light amber fill,Light green fill,Light red fill,Light violet fill,Light gray fill',
   'a phase has Fill and Text; its fills are the six light ones and then the standard twelve');
await page.click('#ps-ltl-cc-cur');
await wait(250);
ok((await dock()).hex === '#d9e6f7', 'opened on Habituation it shows its light blue');
await openPart(tl.id, 'phase', 1);
d = await dock();
ok(d.open && d.hex === '#fbe9c0', 'Baseline opened: the picker is still there and shows Baseline\'s amber');
await openPart(tl.id, 'event', 1);
ok(!(await dock()).open, 'and it is not open on an event because of that');
await openPart(tl.id, 'phase', 1);
await page.click('#ps-ltl-cc-cur');
await wait(200);
ok(!(await dock()).open, 'the chip closes it for phases');

console.log('case 6: the name on a phase reads on its fill');
let name = await drawn(tl.id, 'lay-phase-name', 2);
ok(name.length === 1 && name[0].text === 'Drug treatment' && name[0].fill === '#22364d', 'on its light fill, Drug treatment is written in the timeline\'s color');
await openPart(tl.id, 'phase', 2);
await page.click('#ps-ltl-part .ps-cc-chip[data-color="#32295e"]');
await wait(250);
name = await drawn(tl.id, 'lay-phase-name', 2);
ok((await item(tl.id)).plan.phases[2].fill === '#32295e' && (await drawn(tl.id, 'lay-phase', 2))[0].fill === '#32295e' && name[0].fill === '#ffffff',
   'filled dark violet, its name turns white by itself (it stayed dark before)');
await page.click('#ps-ltl-part [data-cc-tab="text"]');
await wait(200);
row = await page.evaluate(() => ({ auto: document.querySelector('#ps-ltl-part [data-cc-auto]').getAttribute('aria-pressed'),
    cur: document.getElementById('ps-ltl-cc-cur').style.background,
    n: document.querySelectorAll('#ps-ltl-cc-quick .ps-cc-chip').length,
    dots: Array.from(document.querySelectorAll('#ps-ltl-part .ps-cc-dot')).map(x => x.style.background),
    name: document.querySelector('#ps-ltl-cc-quick .ps-cc-chip').getAttribute('aria-label') }));
ok(row.auto === 'true' && row.cur === 'rgb(255, 255, 255)' && row.n === 12 && row.name === 'Blue text' &&
   row.dots.join('|') === 'rgb(50, 41, 94)|rgb(255, 255, 255)',
   'Text: Auto is on, the chip shows the white in use, and the two buttons show the fill and the text color');
await page.click('#ps-ltl-part .ps-cc-chip[data-color="#faca59"]');
await wait(250);
name = await drawn(tl.id, 'lay-phase-name', 2);
ok((await item(tl.id)).plan.phases[2].text === '#faca59' && name[0].fill === '#faca59', 'a text color of its own: yellow on the violet');
let svg = (await page.evaluate(() => window.PS_SHELL.exportSource('white'))).svg;
ok(/<rect[^>]*fill="#32295e"/.test(svg) && /<text[^>]*fill="#faca59"[^>]*>Drug treatment</.test(svg), 'and the exported file draws the same fill and the same name');
await page.click('#ps-ltl-part [data-cc-auto]');
await wait(250);
ok((await item(tl.id)).plan.phases[2].text === undefined && (await drawn(tl.id, 'lay-phase-name', 2))[0].fill === '#ffffff', 'Auto takes it back to white');
await page.click('#ps-ltl-part [data-cc-tab="fill"]');
await page.click('#ps-ltl-part .ps-cc-chip[data-color="#faca59"]');
await wait(250);
ok((await drawn(tl.id, 'lay-phase-name', 2))[0].fill === '#22364d', 'and on a yellow fill, where the timeline\'s color reads, it is the timeline\'s color again');
// A name too long for its block stands above it, on the page: there Auto is
// the timeline's color whatever the fill.
await openPart(tl.id, 'phase', 1);
await typeIn('#ps-ltl-part [data-ltl-ph="name"]', 'Baseline recordings and handling');
await page.click('#ps-ltl-part .ps-cc-chip[data-color="#000000"]');
await wait(250);
let above = await drawn(tl.id, 'lay-phase-label', 1);
ok(above.length === 1 && above[0].fill === '#22364d' && (await drawn(tl.id, 'lay-phase-name', 1)).length === 0,
   'a name that stands above its block keeps the timeline\'s color over a black fill');

console.log('case 7: an event\'s name takes a color of its own');
await openPart(tl.id, 'event', 3);
await page.click('#ps-ltl-part [data-cc-tab="text"]');
await wait(150);
await page.click('#ps-ltl-part .ps-cc-chip[data-color="#902634"]');
await wait(250);
let label = await drawn(tl.id, 'lay-ev-label', 3);
ok((await item(tl.id)).plan.events[3].text === '#902634' && label[0].text === 'Tissue' && label[0].fill === '#902634' &&
   (await drawn(tl.id, 'lay-ev-mark', 3))[0].fill === '#22364d', 'Tissue is written in red and its triangle keeps its own color');
await page.click('#ps-ltl-part [data-cc-tab="mark"]');
await wait(150);

console.log('case 8: a mark has a length and a width; a repeated event has the width of its line');
// Tissue is a triangle.
let rows = await page.evaluate(() => Array.from(document.querySelectorAll('#ps-ltl-part [data-ltl-size]')).map(r => ({
    what: r.getAttribute('data-ltl-size'), shown: r.getClientRects().length > 0, label: r.querySelector('span').textContent,
    v: r.querySelector('input[type="range"]').value, n: r.querySelector('input[type="number"]').value,
    ph: r.querySelector('input[type="number"]').placeholder })));
ok(rows.map(r => r.what + ':' + r.shown).join() === 'len:true,w:true,linew:false' && rows[0].n === '' && rows[0].ph === rows[0].v,
   'a single event: Length and Width, no Line; the numbers are blank and say the usual size (' + rows[0].ph + ')');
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
// A dot has one size; a width does not follow a change of mark.
await typeIn('#ps-ltl-part [data-ltl-ev="wnum"]', '20');
await page.click('#ps-ltl-part [data-ltl-ev="marker"][data-v="dot"]');
await wait(250);
rows = await page.evaluate(() => Array.from(document.querySelectorAll('#ps-ltl-part [data-ltl-size]')).map(r => ({
    shown: r.getClientRects().length > 0, label: r.querySelector('span').textContent })));
ok((await item(tl.id)).plan.events[3].w === undefined && rows[0].label === 'Size' && rows[0].shown && !rows[1].shown,
   'as a dot it has a Size and no Width, and the width it had as a triangle is gone');
await page.click('#ps-ltl-part [data-ltl-ev="marker"][data-v="tick"]');
await wait(250);
await typeIn('#ps-ltl-part [data-ltl-ev="wnum"]', '4');
let tick = (await drawn(tl.id, 'lay-ev-mark', 3))[0];
ok(tick.tag === 'line' && tick.sw === 4 && await page.evaluate(() => document.querySelector('#ps-ltl-part [data-ltl-size="len"] span').textContent === 'Length'),
   'as a tick its width is the thickness of the line (4px)');
// Daily injections: arrows under a bracket.
await openPart(tl.id, 'event', 0);
rows = await page.evaluate(() => Array.from(document.querySelectorAll('#ps-ltl-part [data-ltl-size]')).map(r => r.getClientRects().length > 0));
let br = (await drawn(tl.id, 'lay-ev-bracket', 0))[0];
const tall0 = (await item(tl.id)).h;
ok(rows.join() === 'true,true,true' && br.sw === 1, 'an event that repeats has Line as well, and its bracket is 1px to begin with');
await slide('#ps-ltl-part [data-ltl-ev="linew"]', [2, 3]);
br = (await drawn(tl.id, 'lay-ev-bracket', 0))[0];
ok((await item(tl.id)).plan.events[0].lineW === 3 && br.sw === 3, 'the Line slider makes the bracket 3px thick');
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

console.log('case 9: the table typed again keeps it, and so does a saved project');
const before9 = (await item(tl.id)).plan;
await openPart(tl.id, null);
await page.click('#ps-ltl-edit-table');
await wait(400);
await page.click('#ps-wizard-add');
await wait(500);
const after9 = (await item(tl.id)).plan;
ok(after9.events[0].len === 20 && after9.events[0].w === 3 && after9.events[0].lineW === 3 &&
   after9.events[3].text === '#902634' && after9.events[3].w === 4 && after9.events.length === before9.events.length,
   'Edit as a table, then Update: the sizes of the marks and the color of a name are still there');
const text = await page.evaluate(() => window.PS_SHELL.projectText());
ok(/"lineW":\s*3\b/.test(text) && /"len":\s*20\b/.test(text) && text.indexOf('ps-lcp') === -1,
   'a saved project holds the sizes, and nothing about the picker');

console.log('case 10: the timeline\'s own color and a hand-built band use the same row');
row = await page.evaluate(() => {
    const quick = document.getElementById('ps-ltl-tlcc-quick');
    return { colors: Array.from(quick.querySelectorAll('.ps-cc-chip')).map(c => c.getAttribute('data-color')),
             lead: Array.from(quick.querySelectorAll('.ps-cc-lead')).map(c => c.getAttribute('aria-label')),
             shown: document.getElementById('ps-ltl-tlcc-cur').getClientRects().length > 0,
             pressed: Array.from(quick.querySelectorAll('[aria-pressed="true"]')).map(c => c.getAttribute('data-color')) };
});
ok(row.shown && row.colors.length === 15 && row.colors.slice(3).join() === ENGINE_STD.join() &&
   row.lead.join() === 'Ink timeline,Muted timeline,Faint timeline' && row.pressed.join() === '#22364d',
   'the whole timeline: its three inks, then the standard twelve, the ink in use marked');
await page.click('#ps-ltl-tlcc-quick .ps-cc-chip[data-color="#2d5c94"]');
await wait(250);
ok((await item(tl.id)).color === '#2d5c94' && (await drawn(tl.id, 'lay-ev-label', 1))[0].fill === '#2d5c94' &&
   (await drawn(tl.id, 'lay-ev-label', 3))[0].fill === '#902634',
   'blue recolors the line and every name with no color of its own, and leaves the red Tissue alone');
await page.evaluate(() => window.PS_SHELL.runCommand('insert-timeline'));
await wait(400);
const free = (await items()).find(i => i.kind === 'timeline' && !i.plan);
await page.click('#ps-ltl-add-band');
await wait(300);
row = await page.evaluate(() => ({ part: window.PS_SHELL.timelinePart(),
    colors: Array.from(document.querySelectorAll('#ps-ltl-cc-quick .ps-cc-chip')).map(c => c.getAttribute('data-color')),
    tabs: document.querySelectorAll('#ps-ltl-part [data-cc-tab]').length,
    label: document.querySelector('#ps-ltl-part .ps-cc > .ps-layout-field-label').textContent }));
ok(row.part && row.part.kind === 'band' && row.colors.length === 18 && row.tabs === 0 && row.label === 'Fill',
   'a band of a hand-built timeline: one color, Fill, its six pale fills and the standard twelve');
await page.click('#ps-ltl-part .ps-cc-chip[data-color="#5bb1ba"]');
await wait(250);
ok((await item(free.id)).bands[0].fill === '#5bb1ba' && (await drawn(free.id, 'lay-band', 0))[0].fill === '#5bb1ba', 'one click fills it teal');
await page.evaluate(ids => window.PS_SHELL.selectLayoutItems(ids), [tl.id, free.id]);
await wait(250);
ok(await page.evaluate(() => { const c = document.getElementById('ps-ltl-tlcc-cur');
       return c.classList.contains('ps-cc-mixed') && /mixed/.test(c.getAttribute('aria-label')) &&
              document.querySelectorAll('#ps-ltl-tlcc-quick [aria-pressed="true"]').length === 0; }),
   'two timelines of different colors: the chip says mixed and no color is marked');
await page.click('#ps-ltl-tlcc-quick .ps-cc-chip[data-color="#5f6f80"]');
await wait(250);
ok((await item(tl.id)).color === '#5f6f80' && (await item(free.id)).color === '#5f6f80', 'and one click gives both the same');

console.log('case 11: the card the other figure parts open is the same picker');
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
