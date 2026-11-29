// The Layouts side panel shows what is selected and nothing else, and a
// timeline's panel is the charts' panel (Nov 2026; Torry, first: "the
// options are a little overwhelming", then, of the form that followed:
// "when I click on a bar ... I have larger buttons like summary, direction,
// color ... I'm really looking for consistency here"). One click on a
// timeline once showed 101 controls in a panel 2,192 px tall. Now:
//   (1) with any item selected, Page and Guides step aside and a bar says
//       Layout editing; a click on the empty page, Escape or the bar's Done
//       button brings them back;
//   (2) a timeline as a whole gets the charts' panel: a title bar, the tabs
//       Timeline, Parts and Position, a row of buttons (Add, Table, then
//       Text and Color), and one strip for the button that is pressed;
//   (3) a click on a mark opens that event alone: Event - its name, a way
//       back, Delete in the title bar, the tabs Mark and Label, and a
//       dashed box on the figure; each button's strip edits it;
//   (4) a mark dragged along the line keeps its panel, and When follows;
//   (5) a click on a phase opens the phase (no color card on the way): its
//       times, its fill with the picker docked under the strip, its corner;
//   (6) a click on a group name opens the group: rename, move, delete;
//   (7) a click on the axis opens the axis (Axis, Line, Numbers), and a
//       click on a number under it opens Numbers: their size and color;
//   (8) Escape from the figure closes the part, then the selection; Delete
//       with a part open removes the part and leaves the timeline;
//   (9) the Parts tab is the keyboard's way to a part, the arrows move
//       between the tabs, and the way back returns to the list;
//   (10) a double-click still edits a name where it stands, and on the line
//        still adds an event, whose panel is then the open one;
//   (11) the hand-built kind works the same: a tick, a band, the line, and
//        the looks of a tick's and a band's label;
//   (12) the dashed box never reaches a file; several timelines show only
//        the look they share;
//   (13) the face that is clicked says which tab opens: a name opens Label,
//        a mark opens Mark, the bracket of an event that repeats opens
//        Line, a block opens Phase, a number opens Numbers;
//   (14) a name has a size, bold, italic and a color of its own;
//   (15) Applies to turns a change to one part into a change to all of its
//        kind, in one undo step, and All text is the timeline's own text;
//   (16) every view of every kind shows exactly one strip, the pressed
//        button's, and fits a laptop window.
// CONTROL: on the page before the charts' panel (8d3a12c) case 1 is red at
// its third check (that page has a Page and guides link under the panel,
// not a Layout editing bar over it), case 2 is red at the control count (30
// against a ceiling of 20) and at the title bar, and the run stops at the
// tabs of the panel, which that page does not have.
//
// Usage: node standalone/verify/layout-timeline-parts-check.mjs
//        PS_PAGE=standalone/dist/pandion-plots.html node ... (single-file build)

import { createRequire } from 'node:module';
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
const PAGE = 'file://' + (process.env.PS_PAGE
    ? path.resolve(process.env.PS_PAGE)
    : path.resolve(new URL('.', import.meta.url).pathname, '..', 'index.html'));
let failures = 0;
function ok(cond, label) { if (cond) console.log('  ok  ' + label); else { console.log('  FAIL ' + label); failures++; } }

const browser = await pw.chromium.launch();
// A laptop window: the old panel needed almost three of these.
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
const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
const items = () => page.evaluate(() => window.PS_SHELL.chart().items);
const item = async id => (await items()).find(i => i.id === id);
const part = () => page.evaluate(() => window.PS_SHELL.timelinePart ? window.PS_SHELL.timelinePart() : undefined);
const sel = () => page.evaluate(() => window.PS_SHELL.layoutSelection());
// What the panel's own hook says is showing, and (with an argument) a view
// opened without a click, for the checks that are not about clicking.
const gp = want => page.evaluate(w => window.PS_SHELL.timelinePanel ? window.PS_SHELL.timelinePanel(w) : null, want || null);
// The side panel as a person meets it: what is on screen, how many
// controls, how tall.
const panel = () => page.evaluate(() => {
    const pane = document.getElementById('ps-inspector-layout'), rail = document.getElementById('ps-settings-panel');
    const shown = c => {
        if (!c.getClientRects().length) return false;
        const from = c.tagName === 'SUMMARY' ? c.parentElement.parentElement : c.parentElement;
        return !(from && from.closest && from.closest('details:not([open])'));
    };
    const on = id => { const n = document.getElementById(id); return !!n && shown(n); };
    const ctl = Array.from(pane.querySelectorAll('input,select,button,textarea,summary')).filter(shown);
    const title = document.getElementById('ps-ltl-title');
    const bar = document.querySelector('#ps-layout-pageback .ps-dock-bar-label');
    return { controls: ctl.length, height: pane.scrollHeight, room: rail.clientHeight,
             page: on('ps-lpage'), guides: on('ps-lsnap'), done: on('ps-layout-show-page'),
             bar: bar && shown(bar) ? bar.textContent : '',
             layers: on('ps-layout-layers'), back: on('ps-ltl-back'),
             title: title && shown(title) ? title.textContent : '',
             sub: document.getElementById('ps-inspector-subtitle').textContent,
             addEvent: on('ps-ltl-add-event'), addTick: on('ps-ltl-add-tick'),
             table: on('ps-ltl-edit-table'), size: on('ps-ltl-size'), posX: on('ps-ctx-lx'),
             ends: !!Array.from(document.querySelectorAll('[data-ltl-ends]')).filter(shown).length,
             unit: on('ps-ltl-ax-unit'),
             halo: document.querySelectorAll('.ps-litem [data-role="lay-part-halo"]').length };
});
// The timeline's panel, piece by piece: the title bar, the tabs, the row of
// buttons (a bar where the divider stands), the strips that show, Applies
// to (a star on the side that is pressed), and whether the picker is docked.
const view = () => page.evaluate(() => {
    const box = document.getElementById('ps-ltl-part'), root = box && box.querySelector('.ps-gp');
    const shown = c => !!c && c.getClientRects().length > 0;
    if (!shown(root)) return null;
    const all = q => Array.from(root.querySelectorAll(q)).filter(shown);
    const pressed = all('.ps-gp-chip[aria-pressed="true"]'), tabsOn = all('.ps-gp-tab[aria-selected="true"]');
    const eb = root.querySelector('.ps-gp-eyebrow'), del = root.querySelector('.ps-gp-icb');
    const name = root.querySelector('#ps-ltl-title'), chips = root.querySelector('.ps-gp-chips');
    return { kind: root.getAttribute('data-kind'), key: root.getAttribute('data-gp-key'),
             title: name ? name.textContent : '', eyebrow: eb ? eb.textContent : '',
             back: !!eb && eb.id === 'ps-ltl-back' && eb.tagName === 'BUTTON' && shown(eb),
             trash: shown(del) ? del.getAttribute('aria-label') : '',
             tabs: all('.ps-gp-tab').map(t => t.textContent.trim()),
             tab: tabsOn.length === 1 ? tabsOn[0].getAttribute('data-gp-tab') : tabsOn.length ? '?' : '',
             chips: all('.ps-gp-chip').map(c => c.getAttribute('data-gp-chip')),
             row: Array.from(chips ? chips.children : []).map(k =>
                 k.classList.contains('ps-gp-chipdiv') ? '|' : k.getAttribute('data-gp-chip')).join(' '),
             chip: pressed.length === 1 ? pressed[0].getAttribute('data-gp-chip') : pressed.length ? '?' : '',
             strips: all('.ps-gp-strip').map(s => s.getAttribute('data-gp-strip')),
             scope: all('[data-gp-scope]').map(b => b.textContent + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')),
             picker: shown(root.querySelector('.ps-gp-dock .ps-lcp')) };
});
// A click on a tab or on a button of the panel, as a person makes it.
const tab = async id => { await page.click('#ps-ltl-part [data-gp-tab="' + id + '"]'); await wait(200); };
const chip = async id => { await page.click('#ps-ltl-part [data-gp-chip="' + id + '"]'); await wait(200); };
const active = () => page.evaluate(() => {
    const a = document.activeElement;
    if (!a || a === document.body) return null;
    const box = document.getElementById('ps-ltl-part');
    return { id: a.id || '', tag: a.tagName, connected: a.isConnected, inPanel: !!box && box.contains(a),
             inStrip: !!(a.closest && a.closest('.ps-gp-strip')),
             ev: a.getAttribute('data-ltl-ev') || '', rw: a.getAttribute('data-ltl-rw') || '',
             color: a.getAttribute('data-color') || '', part: a.getAttribute('data-ltl-part') || '',
             idx: a.getAttribute('data-idx') || '', hex: !!(a.classList && a.classList.contains('ps-lcp-hex')),
             whole: a.selectionStart === 0 && a.value != null && a.selectionEnd === String(a.value).length };
});
const pop = () => page.evaluate(() => { const p = document.getElementById('ps-lcolorpop'); return !!p && p.style.display === 'block'; });
// Where a drawn part of one timeline is on screen.
const at = (id, role, pick, fx) => page.evaluate(([id, role, pick, fx]) => {
    const ns = Array.from(document.querySelectorAll('.ps-litem[data-item-id="' + id + '"] [data-role="' + role + '"]'));
    const n = typeof pick === 'string' ? ns.find(x => x.textContent === pick || x.getAttribute('data-row') === pick)
            : ns.find(x => Number(x.getAttribute('data-idx')) === pick) || ns[pick];
    if (!n) return null;
    const r = n.getBoundingClientRect();
    return { x: r.left + r.width * (fx == null ? 0.5 : fx), y: r.top + r.height / 2, w: r.width, h: r.height, left: r.left, top: r.top };
}, [id, role, pick, fx]);
// One attribute of a drawn part (the first with this role and place).
const drawn = (id, role, idx, attr) => page.evaluate(([id, role, idx, attr]) => {
    const ns = Array.from(document.querySelectorAll('.ps-litem[data-item-id="' + id + '"] [data-role="' + role + '"]'));
    const n = idx == null ? ns[0] : ns.find(x => Number(x.getAttribute('data-idx')) === idx);
    return n ? n.getAttribute(attr) : undefined;
}, [id, role, idx, attr]);
const haloBox = id => page.evaluate(id => {
    const h = document.querySelector('.ps-litem[data-item-id="' + id + '"] [data-role="lay-part-halo"]');
    if (!h) return null;
    const r = h.getBoundingClientRect();
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
}, id);
// The main axis of a timeline that keeps its table: where a time is on
// screen, and the height of the line.
const axisAt = (id, t) => page.evaluate(([id, t]) => {
    const it = window.PS_SHELL.chart().items.find(i => i.id === id), a = it.plan.axis;
    const strips = Array.from(document.querySelectorAll('.ps-litem[data-item-id="' + id + '"] [data-role="lay-axis"]'));
    const r = strips.find(n => !(n.getAttribute('data-row') || '')).getBoundingClientRect();
    return { x: r.left + r.width * (t - a.start) / (a.end - a.start), y: r.top + r.height / 2 };
}, [id, t]);
const inside = (h, p) => !!h && !!p && p.x >= h.left - 1 && p.x <= h.right + 1 && p.y >= h.top - 1 && p.y <= h.bottom + 1;
// A slider moved the way a hand moves it: the value, then the two events.
const slide = (q, v) => page.evaluate(([q, v]) => {
    const r = document.querySelector('#ps-ltl-part ' + q);
    r.value = String(v);
    r.dispatchEvent(new Event('input', { bubbles: true }));
    r.dispatchEvent(new Event('change', { bubbles: true }));
}, [q, v]);
const undo = async n => { for (let k = 0; k < (n || 1); k++) { await page.click('#ps-lundo'); await wait(280); } };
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
const emptySpot = () => page.evaluate(() => {
    // A point of the page no item covers.
    const cv = document.getElementById('ps-lcanvas').getBoundingClientRect();
    return { x: cv.right - 30, y: cv.bottom - 30 };
});

console.log('case 1: with an item selected, Page and Guides step aside');
let p = await panel();
ok(p.page && p.guides && !p.done && p.layers, 'nothing selected: the panel is the page, the guides and the layers');
await page.evaluate(() => window.PS_SHELL.runCommand('insert-box'));
await wait(400);
p = await panel();
ok(!p.page && !p.guides, 'a box selected: Page and Guides are gone from the panel');
ok(p.done && p.bar === 'Layout editing' && p.posX && p.layers,
   'a bar says Layout editing with a Done button, over its position and the layers (no bar = control red)');
let spot = await emptySpot();
await page.mouse.click(spot.x, spot.y);
await wait(300);
p = await panel();
ok(p.page && p.guides && !p.done && (await sel()).length === 0, 'a click on the empty page brings them back');
const boxId = (await items())[0].id;
await page.evaluate(id => window.PS_SHELL.selectLayoutItems([id]), boxId);
await wait(250);
await page.focus('#ps-layout-show-page');
await page.keyboard.press('Enter');
await wait(300);
p = await panel();
ok(p.page && (await sel()).length === 0 &&
   await page.evaluate(() => document.activeElement && document.activeElement.id === 'ps-lpage'),
   'so does Done, and the keyboard lands on the page size');
await page.evaluate(id => window.PS_SHELL.selectLayoutItems([id]), boxId);
await wait(250);
await page.focus('#ps-lviewport');
await page.keyboard.press('Escape');
await wait(250);
ok((await panel()).page, 'and so does Escape from the figure');
await page.evaluate(id => window.PS_SHELL.selectLayoutItems([id]), boxId);
await wait(200);
await page.keyboard.press('Delete');
await wait(300);

console.log('case 2: a timeline as a whole gets the charts\' panel');
const tl = await addFromWizard('clinical');
ok(tl && tl.plan && tl.plan.events.length === 3 && tl.plan.phases.length === 4 && tl.plan.rows.length === 2,
   'the clinical study preset: three events, four phases, two groups');
p = await panel();
let v = await view();
ok(p.height <= p.room, 'the whole panel fits the window without scrolling (' + p.height + ' px in ' + p.room + '; it was 2,192)');
ok(p.controls <= 20, p.controls + ' controls on screen (it was 101)');
ok(v && v.kind === 'timeline' && v.title === 'Timeline' && p.sub === 'Timeline' && !v.back && !v.trash &&
   v.eyebrow === await page.evaluate(() => window.PS_SHELL.chart().name),
   'its title bar: the layout\'s name over Timeline, no way back and nothing to delete');
ok(v.tabs.join('|') === 'Timeline|Parts|Position' && v.tab === 'timeline',
   'three tabs, Timeline, Parts and Position, and Timeline is showing');
ok(v.row === 'add table | text color' && v.chip === 'add',
   'a row of buttons: Add and Table, a divider, then Text and Color; Add is pressed');
ok(v.strips.join() === 'add' && p.addEvent && !p.table && !p.size && !v.picker,
   'one strip under them, Add\'s: the Add buttons and nothing of the other three');
ok(!p.page && !p.posX && !p.unit && !p.ends && p.done && p.layers,
   'no Page, and position, the axis and the line are not laid out in the open');
ok(await page.evaluate(() => document.querySelectorAll('#ps-ltl-events, #ps-ltl-phases, #ps-ltl-rows, #ps-ltl-hint, #ps-ltl-partsfold, #ps-ltl-linefold').length === 0),
   'the lists of every event, phase and group, and the folds, are gone from the panel');
await chip('table');
p = await panel(); v = await view();
ok(v.chip === 'table' && v.strips.join() === 'table' && p.table && !p.addEvent, 'Table swaps the strip: Edit as a table, and the Add buttons are gone');
await chip('text');
p = await panel(); v = await view();
ok(v.strips.join() === 'text' && p.size && !p.table && !v.picker, 'Text: the size of every name and number');
await chip('color');
p = await panel(); v = await view();
ok(v.strips.join() === 'color' && v.picker && !(await pop()) && p.height <= p.room &&
   await page.evaluate(() => !!document.querySelector('#ps-ltl-part [data-ltl-color][data-color="#5f6f80"]')),
   'Color: the color row, and the picker docked under the strip, in the panel (' + p.height + ' px)');
ok(p.controls <= 40, 'with the picker that is ' + p.controls + ' controls');
await tab('position');
p = await panel(); v = await view();
ok(v.tab === 'position' && p.posX && v.chips.length === 0 &&
   await page.evaluate(() => { const s = document.getElementById('ps-layout-pos-section'), pn = document.getElementById('ps-gp-pane'); return !!s && !!pn && pn.contains(s); }),
   'the Position tab holds position and size');
await page.fill('#ps-ctx-lw', '6');
await page.dispatchEvent('#ps-ctx-lw', 'change');
await wait(300);
ok(Math.round((await item(tl.id)).w) === 576, 'and a typed width of 6 in still resizes the timeline');
await tab('timeline');
await chip('add');
p = await panel(); v = await view();
ok(!p.posX && v.tab === 'timeline' && p.addEvent, 'back on the Timeline tab, position is put away again');
await page.evaluate(id => { window.PS_SHELL.chart().items.find(i => i.id === id).w = 700; window.PS_SHELL.selectLayoutItems([id]); }, tl.id);
await wait(300);

console.log('case 3: a click on a mark opens that event alone');
let m = await at(tl.id, 'lay-ev', 0);
await page.mouse.click(m.x, m.y);
await wait(300);
let pt = await part();
p = await panel(); v = await view();
ok(pt && pt.kind === 'event' && pt.idx === 0 && pt.id === tl.id, 'the open part is the first event');
ok((await sel()).join() === tl.id, 'the timeline is still the selected item');
ok(v.title === 'Event - Randomization' && v.eyebrow === 'Timeline' && v.back && v.trash === 'Delete Randomization' &&
   p.sub === 'Timeline, event' && !p.addEvent && !p.layers && p.done,
   'the title bar says Event - Randomization, with a way back and Delete; no Add buttons, no layers');
ok(v.tabs.join('|') === 'Mark|Label' && v.tab === 'mark', 'two tabs, Mark and Label; the mark was clicked, so Mark shows');
ok(v.row === 'when group | shape color size' && v.chip === 'shape' && v.strips.join() === 'shape',
   'When and Group, a divider, then Shape, Color and Size; Shape\'s strip shows (it happens once, so no Line)');
ok(p.controls <= 40 && p.height <= p.room, p.controls + ' controls, ' + p.height + ' px');
ok(await page.evaluate(() => document.querySelector('#ps-ltl-part [data-ltl-ev="marker"][aria-pressed="true"]').getAttribute('data-v') === 'arrow' &&
       document.querySelectorAll('#ps-ltl-part [data-ltl-ev="marker"]').length === 5),
   'five shapes, each a picture and a word, and the arrow is pressed');
ok(p.halo === 1 && inside(await haloBox(tl.id), m), 'a dashed box on the figure marks the event');
ok(!(await pop()), 'and nothing else opened');
await tab('label');
v = await view();
ok(v.tab === 'label' && v.chips.length === 0 && v.strips.length === 0 && v.picker &&
   await page.evaluate(() => document.getElementById('ps-ltl-ev-name-0').value === 'Randomization' &&
       !!document.querySelector('#ps-ltl-part [data-gp-text="size"]') && !!document.querySelector('#ps-ltl-part [data-gp-text="bold"]') &&
       !!document.querySelector('#ps-ltl-part [data-ltl-ev="textink"]')),
   'Label is the rows any text has: the name, Size with B and I, Color, and the picker');
await page.fill('#ps-ltl-ev-name-0', 'Allocation');
await wait(250);
ok((await item(tl.id)).plan.events[0].name === 'Allocation' && !!(await at(tl.id, 'lay-ev-label', 'Allocation')),
   'typing a name renames it on the figure as it is typed');
v = await view();
ok(v.title === 'Event - Allocation' && v.trash === 'Delete Allocation' && (await active()).id === 'ps-ltl-ev-name-0',
   'the title bar follows, and the field being typed in keeps the keyboard');
await tab('mark');
await chip('when');
v = await view();
ok(v.strips.join() === 'when' && v.scope.length === 0 &&
   await page.evaluate(() => document.querySelector('#ps-ltl-part [data-ltl-ev="when"]').value === '0'),
   'When: week 0, and no Applies to (a time belongs to one event)');
const x0 = (await at(tl.id, 'lay-ev', 0)).x;
await page.fill('#ps-ltl-part [data-ltl-ev="when"]', '4');
await page.keyboard.press('Tab');
await wait(300);
ok((await item(tl.id)).plan.events[0].when === '4' && (await at(tl.id, 'lay-ev', 0)).x > x0 + 20,
   'a typed time moves its mark');
let a = await active();
ok(!!a && a.connected && a.ev !== 'when', 'and Tab went on to the next control (the panel was not rebuilt under it)');
await page.fill('#ps-ltl-part [data-ltl-ev="when"]', '2-6');
await page.keyboard.press('Enter');
await wait(300);
v = await view(); a = await active();
ok(v.row === 'when group | shape color size line' && v.chip === 'when' && a && a.ev === 'when',
   'a run of times (2-6) adds the Line button, and the When field keeps the keyboard through it');
await page.fill('#ps-ltl-part [data-ltl-ev="when"]', '4');
await page.keyboard.press('Enter');
await wait(300);
ok((await view()).row === 'when group | shape color size' && (await item(tl.id)).plan.events[0].when === '4',
   'one time again, and Line is gone');
await chip('shape');
await page.click('#ps-ltl-part [data-ltl-ev="marker"][data-v="diamond"]');
await wait(250);
await chip('color');
await page.click('#ps-ltl-part [data-ltl-ev="ink"][data-color="#902634"]');
await wait(250);
let ev = (await item(tl.id)).plan.events[0];
a = await active();
ok(ev.marker === 'diamond' && ev.color === '#902634' && a && a.color === '#902634',
   'a shape and a color are one click each in their strips, and the color pressed keeps the keyboard');
ok(await page.evaluate(() => getComputedStyle(document.querySelector('#ps-ltl-part [data-gp-chip="color"] .ps-gp-sw')).backgroundColor === 'rgb(144, 38, 52)') &&
   (await view()).picker,
   'the Color button wears the color in use, and the picker stands under its strip');
await chip('group');
await page.selectOption('#ps-ltl-part [data-ltl-ev="row"]', 'Placebo');
await wait(300);
ok((await item(tl.id)).plan.events[0].row === 'Placebo' &&
   await page.evaluate(() => document.querySelector('#ps-ltl-part [data-ltl-ev="row"]').value === 'Placebo') &&
   (await part()).idx === 0 && (await panel()).halo === 1,
   'Group moves it to a group; its panel and its dashed box stay');
await chip('when');
await page.fill('#ps-ltl-part [data-ltl-ev="when"]', 'soon');
await page.keyboard.press('Enter');
await wait(250);
ok((await item(tl.id)).plan.events[0].when === '4' &&
   await page.evaluate(() => document.querySelector('#ps-ltl-part [data-ltl-ev="when"]').value === '4'),
   'a time that is not a time is refused and the field goes back');

console.log('case 4: a mark dragged along the line keeps its panel, and When follows');
await chip('group');
await page.selectOption('#ps-ltl-part [data-ltl-ev="row"]', '');
await wait(250);
await chip('when');
await page.click('#ps-ltl-part [data-ltl-ev="when"]');
m = await at(tl.id, 'lay-ev', 2);
const wk16 = await axisAt(tl.id, 16);
a = await active();
ok(a && a.ev === 'when', '(the keyboard is in the When field of the first event)');
await page.mouse.move(m.x, m.y);
await page.mouse.down();
await wait(120);
pt = await part(); v = await view();
ok(pt && pt.kind === 'event' && pt.idx === 2 && v.title === 'Event - Follow-up visit' && v.chip === 'when',
   'the press on another mark opens that event, on the button the panel was on');
await page.mouse.move(m.x - 12, m.y, { steps: 3 });
await page.mouse.move(wk16.x, m.y, { steps: 6 });
await wait(150);
a = await active();
ok(await page.evaluate(() => document.querySelector('#ps-ltl-part [data-ltl-ev="when"]').value === '16') && a && a.ev === 'when',
   'mid-drag, over week 16, the When field already reads 16, though it has the keyboard');
ok((await panel()).halo === 1, 'and the dashed box is still on it');
await page.mouse.up();
await wait(350);
ok((await item(tl.id)).plan.events[2].when === '16' && (await part()).idx === 2, 'dropped, the event happens at 16 and its panel is still open');
await undo();
ok((await item(tl.id)).plan.events[2].when === '24', 'one Undo puts it back at 24');

console.log('case 5: a click on a phase opens the phase');
let ph = await at(tl.id, 'lay-phase', 3);
await page.mouse.click(ph.x, ph.y);
await wait(450);
pt = await part();
p = await panel(); v = await view();
ok(pt && pt.kind === 'phase' && pt.idx === 3 && v.title === 'Phase - Follow-up' && v.back && v.trash === 'Delete Follow-up',
   'the Follow-up block opens the fourth phase');
ok(v.tabs.join('|') === 'Phase|Label' && v.tab === 'phase' && v.row === 'when group | fill corner' && v.chip === 'fill',
   'Phase and Label; When and Group, a divider, then Fill and Corner; Fill is pressed');
ok(!(await pop()), 'and no color card opened on the way (a click used to open one)');
ok(inside(await haloBox(tl.id), ph), 'the dashed box is on the block');
ok(v.picker && v.strips.join() === 'fill' && p.height <= p.room && p.controls <= 40,
   'the charts\' picker is docked under the Fill strip without a click (' + p.controls + ' controls, ' + p.height + ' px)');
await page.click('#ps-ltl-part [data-ltl-ph="fillto"][data-color="#d6ecc6"]');
await wait(250);
ok((await item(tl.id)).plan.phases[3].fill === '#d6ecc6' && (await drawn(tl.id, 'lay-phase', 3, 'fill')) === '#d6ecc6' &&
   await page.evaluate(() => getComputedStyle(document.querySelector('#ps-ltl-part [data-gp-chip="fill"] .ps-gp-sw')).backgroundColor === 'rgb(214, 236, 198)'),
   'a fill is one click, and the Fill button wears it');
await page.click('#ps-ltl-cc-cur');
await wait(300);
a = await active();
ok((await view()).picker && !(await pop()) && a && a.hex && (await part()).kind === 'phase',
   'the chip that shows the color leads into the picker (its hex field); the picker stays, and no card opens');
await chip('when');
v = await view();
ok(v.strips.join() === 'when' && !v.picker && v.scope.length === 0 &&
   await page.evaluate(() => document.querySelector('#ps-ltl-part [data-ltl-ph="from"]').value === '12' &&
       document.querySelector('#ps-ltl-part [data-ltl-ph="to"]').value === '24'),
   'When: from 12 to 24, and the picker is put away with the Fill strip');
await page.fill('#ps-ltl-part [data-ltl-ph="to"]', '20');
await page.keyboard.press('Tab');
await wait(300);
ok((await item(tl.id)).plan.phases[3].to === 20, 'a typed end shortens it');
await page.fill('#ps-ltl-part [data-ltl-ph="to"]', '5');
await page.keyboard.press('Tab');
await wait(250);
ok((await item(tl.id)).plan.phases[3].to === 20, 'an end before the start is refused');
await chip('corner');
ok((await view()).strips.join() === 'corner' && (await drawn(tl.id, 'lay-phase', 3, 'rx')) === '2' &&
   await page.evaluate(() => { const n = document.querySelector('#ps-ltl-part [data-ltl-ph="cornernum"]'); return n.value === '' && Number(n.placeholder) > 0; }),
   'Corner: blank for the usual small corner, which the field names');
await page.fill('#ps-ltl-part [data-ltl-ph="cornernum"]', '50');
await page.keyboard.press('Tab');
await wait(300);
let rx = Number(await drawn(tl.id, 'lay-phase', 3, 'rx')), bh = Number(await drawn(tl.id, 'lay-phase', 3, 'height'));
ok((await item(tl.id)).plan.phases[3].corner === 50 && Math.abs(rx * 2 - bh) < 0.1 && (await drawn(tl.id, 'lay-phase', 0, 'rx')) === '2',
   '50 percent gives this block round ends (rx ' + rx + ' of ' + bh + ') and leaves the others');
await slide('[data-ltl-ph="corner"]', 30);
await wait(300);
ok((await item(tl.id)).plan.phases[3].corner === 30 && Math.abs(Number(await drawn(tl.id, 'lay-phase', 3, 'rx')) - bh * 0.3) < 0.1,
   'the slider sets it too');
await page.fill('#ps-ltl-part [data-ltl-ph="cornernum"]', '');
await page.keyboard.press('Tab');
await wait(300);
ok((await item(tl.id)).plan.phases[3].corner === undefined && (await drawn(tl.id, 'lay-phase', 3, 'rx')) === '2',
   'and a blank field is the usual corner again');

console.log('case 6: a click on a group name opens the group');
let g = await at(tl.id, 'lay-row-label', 'Drug');
await page.mouse.click(g.x, g.y);
await wait(300);
pt = await part();
p = await panel(); v = await view();
ok(pt && pt.kind === 'row' && pt.idx === 0 && v.title === 'Group - Drug' && v.back && v.trash === 'Delete Drug' && p.controls <= 8,
   'Drug opens the first group, ' + p.controls + ' controls');
ok(v.tabs.length === 0 && v.row === 'name order' && v.chip === 'name' && v.strips.join() === 'name' && v.scope.length === 0,
   'one tab is no tab row: Name and Order, and Name\'s strip');
ok(await page.evaluate(() => document.getElementById('ps-ltl-rw-name-0').value === 'Drug'), 'its name is in the field');
await page.fill('#ps-ltl-rw-name-0', 'Treatment');
await page.keyboard.press('Enter');
await wait(300);
let it = await item(tl.id);
ok(it.plan.rows.join('|') === 'Treatment|Placebo' && it.plan.phases.some(x => x.row === 'Treatment') && !it.plan.phases.some(x => x.row === 'Drug') &&
   (await view()).title === 'Group - Treatment',
   'renamed, it takes its phases with it, and the title bar follows');
await chip('order');
ok((await view()).strips.join() === 'order' &&
   await page.evaluate(() => document.querySelector('#ps-ltl-part [data-ltl-rw="up"]').disabled &&
       !document.querySelector('#ps-ltl-part [data-ltl-rw="down"]').disabled),
   'Order: Move down, and Move up greyed at the top');
await page.focus('#ps-ltl-part [data-ltl-rw="down"]');
await page.keyboard.press('Enter');
await wait(300);
it = await item(tl.id);
pt = await part();
ok(it.plan.rows.join('|') === 'Placebo|Treatment' && pt.kind === 'row' && pt.idx === 1 && (await view()).title === 'Group - Treatment',
   'Move down puts it second, and the panel is still its own');
a = await active();
ok(!!a && a.connected && a.rw === 'up', 'at the bottom, the keyboard is on Move up (Move down has nothing left to do)');
await page.click('#ps-ltl-part [data-ltl-rw="remove"]');
await wait(350);
it = await item(tl.id);
ok(it.plan.rows.join('|') === 'Placebo' && !it.plan.phases.some(x => x.row === 'Treatment') && it.plan.phases.length === 4,
   'Delete, in the title bar, removes the row; its phase goes to the axis');
ok(!(await part()) && (await view()).title === 'Timeline', 'and the panel is the timeline again');
await undo();
ok((await item(tl.id)).plan.rows.length === 2, 'one Undo brings the group back');

console.log('case 7: a click on the axis opens the axis');
let ax = await axisAt(tl.id, 7);
await page.mouse.click(ax.x, ax.y);
await wait(300);
pt = await part();
p = await panel(); v = await view();
ok(pt && pt.kind === 'axis' && v.title === 'Axis' && v.back && !v.trash && p.sub === 'Timeline, time axis',
   'a click on the line opens the axis: a way back, and nothing to delete');
ok(v.tabs.join('|') === 'Axis|Line|Numbers' && v.tab === 'axis' && v.row === 'range step unit breaks' && v.chip === 'range' && !p.ends && !p.unit,
   'Axis, Line and Numbers; Range, Step, Unit and Breaks; the line\'s look is on its own tab');
ok(await page.evaluate(id => !!document.querySelector('.ps-litem[data-item-id="' + id + '"] [data-role="lay-axis-label"]'), tl.id) &&
   inside(await haloBox(tl.id), ax), 'the dashed box is round the axis');
const num = await at(tl.id, 'lay-axis-label', 0);
await page.click('#ps-ltl-back');
await wait(200);
await page.mouse.click(num.x, num.y);
await wait(300);
v = await view();
ok((await part()) && (await part()).kind === 'axis' && v.tab === 'numbers' && v.chips.length === 0 && v.picker,
   'a click on one of its numbers opens the axis on Numbers: their size, their color, the picker');
await page.fill('#ps-ltl-part [data-ltl-ax="numsizenum"]', '14');
await page.keyboard.press('Tab');
await wait(300);
ok((await item(tl.id)).plan.axis.numSize === 14 && (await drawn(tl.id, 'lay-axis-label', null, 'font-size')) === '14' &&
   (await drawn(tl.id, 'lay-ev-label', null, 'font-size')) !== '14',
   'a typed size of 14 is the numbers\' own; the names keep theirs');
await page.click('#ps-ltl-part [data-ltl-ax="numink"][data-color="#902634"]');
await wait(250);
ok((await item(tl.id)).plan.axis.numColor === '#902634' && (await drawn(tl.id, 'lay-axis-label', null, 'fill')) === '#902634',
   'a color is one click');
await page.click('#ps-ltl-part [data-cc-auto]');
await wait(250);
await page.fill('#ps-ltl-part [data-ltl-ax="numsizenum"]', '');
await page.keyboard.press('Tab');
await wait(300);
it = await item(tl.id);
ok(it.plan.axis.numColor === undefined && it.plan.axis.numSize === undefined && (await drawn(tl.id, 'lay-axis-label', null, 'fill')) === '#5f6f80',
   'Auto and a blank size put the usual gray and the usual size back');
await page.mouse.click(ax.x, ax.y);
await wait(300);
ok((await view()).tab === 'axis', 'a click on the line itself goes back to the Axis tab');
await page.fill('#ps-ltl-ax-end', '30');
await page.keyboard.press('Enter');
await wait(300);
ok((await item(tl.id)).plan.axis.end === 30, 'Range: a typed end lengthens the axis');
await chip('breaks');
await page.click('#ps-ltl-add-break');
await wait(300);
ok((await item(tl.id)).plan.breaks.length === 1 &&
   await page.evaluate(() => document.querySelectorAll('#ps-ltl-breaks .ps-ltl-item').length === 1),
   'Breaks: Add break adds a break in time and lists it in the strip');
await chip('unit');
ok((await panel()).unit && await page.evaluate(() => document.getElementById('ps-ltl-ax-unit').value === 'Week' &&
       document.querySelector('#ps-ltl-part [data-ltl-format="prefix"]').getAttribute('aria-pressed') === 'true'),
   'Unit: Week, and what the numbers say (Week 7 is pressed)');
await tab('line');
p = await panel(); v = await view();
ok(v.tab === 'line' && v.row === 'width ticks ends' && v.chip === 'width' && !p.ends, 'the Line tab: Width, Ticks and Ends');
await chip('ends');
await page.click('#ps-ltl-part [data-ltl-ends="plain"]');
await wait(250);
ok((await item(tl.id)).ends === 'plain', 'and Ends is set from its strip');
await undo(3);
ok((await item(tl.id)).plan.axis.end === 24 && (await item(tl.id)).plan.breaks.length === 0 && (await item(tl.id)).ends === 'arrow',
   'three Undos take the three changes back');

console.log('case 8: Escape closes the part, then the selection; Delete removes the part');
await page.click('#ps-ltl-back');
await wait(250);
p = await panel(); v = await view();
ok(!(await part()) && v.title === 'Timeline' && !v.back && p.addEvent && p.halo === 0, 'the way back shows the whole timeline, and the dashed box is gone');
m = await at(tl.id, 'lay-ev', 0);
await page.mouse.click(m.x, m.y);
await wait(300);
await page.focus('#ps-lviewport');
await page.keyboard.press('Escape');
await wait(250);
ok(!(await part()) && (await sel()).join() === tl.id, 'Escape from the figure closes the event and keeps the timeline selected');
await page.keyboard.press('Escape');
await wait(250);
ok((await sel()).length === 0 && (await panel()).page, 'a second Escape clears the selection, and the page is back');
m = await at(tl.id, 'lay-ev', 0);
await page.mouse.click(m.x, m.y);
await wait(300);
ok((await part()) && (await part()).kind === 'event', 'one click on a mark of an unselected timeline goes straight to the event');
await page.focus('#ps-lviewport');
await page.keyboard.press('Delete');
await wait(350);
it = await item(tl.id);
ok(it && it.plan.events.length === 2 && it.plan.events[0].name !== 'Allocation',
   'Delete with the event open removes the event, and the timeline stays');
ok(!(await part()) && (await sel()).join() === tl.id, 'the panel is the timeline again');
await undo();
ok((await item(tl.id)).plan.events.length === 3, 'one Undo brings the event back');
ax = await axisAt(tl.id, 7);
await page.mouse.click(ax.x, ax.y);
await wait(300);
await page.focus('#ps-lviewport');
await page.keyboard.press('Delete');
await wait(300);
ok(!!(await item(tl.id)) && (await part()).kind === 'axis', 'Delete with the axis open removes nothing');
// the blank inside of the timeline: the whole timeline
const blank = await page.evaluate(id => {
    const r = document.querySelector('.ps-litem[data-item-id="' + id + '"]').getBoundingClientRect();
    return { x: r.right - 6, y: r.top + 5 };
}, tl.id);
await page.mouse.click(blank.x, blank.y);
await wait(300);
ok(!(await part()) && (await sel()).join() === tl.id, 'a click on the timeline that meets none of its parts shows the whole timeline');

console.log('case 9: the Parts tab is the keyboard\'s way in, and the way back returns to it');
const xBefore = (await item(tl.id)).x;
await page.focus('#ps-gp-tab-timeline');
await page.keyboard.press('ArrowRight');
await wait(250);
v = await view(); a = await active();
ok(v.tab === 'parts' && a && a.id === 'ps-gp-tab-parts', 'on the tabs, the right arrow moves to Parts and shows it; the keyboard stays on the tab');
await page.keyboard.press('ArrowRight');
await wait(200);
ok((await view()).tab === 'position' && (await active()).id === 'ps-gp-tab-position', 'again, to Position');
await page.keyboard.press('ArrowLeft');
await wait(200);
ok((await view()).tab === 'parts' && (await active()).id === 'ps-gp-tab-parts' && (await item(tl.id)).x === xBefore,
   'and the left arrow back to Parts (the arrows moved the tabs, not the timeline)');
const list = await page.evaluate(() => Array.from(document.querySelectorAll('#ps-ltl-parts [data-ltl-part]')).map(b =>
    b.getAttribute('data-ltl-part') + ':' + b.querySelector('.ps-ltl-partnm').textContent));
ok(list.length === 10 && list[0] === 'axis:Time axis' && list[1] === 'event:Allocation' && list[4] === 'phase:Screening' && list[9].indexOf('row:') === 0,
   'it lists the axis, three events, four phases and two groups (' + list.length + ')');
ok((await panel()).height <= (await panel()).room, 'and the list fits the window');
await page.keyboard.press('Tab');
await page.keyboard.press('Tab');
await page.keyboard.press('Tab');
a = await active();
ok(a && a.part === 'event' && a.idx === '1', 'Tab walks down it');
await page.keyboard.press('Enter');
await wait(300);
pt = await part(); a = await active();
ok(pt && pt.kind === 'event' && pt.idx === 1 && a && a.inPanel && a.inStrip,
   'Enter opens that event with the keyboard inside its panel, in the strip that shows');
await page.focus('#ps-ltl-back');
await page.keyboard.press('Enter');
await wait(300);
a = await active();
ok(!(await part()) && a && a.part === 'event' && a.idx === '1',
   'the way back returns the keyboard to that event in the list');
await tab('timeline');
await page.focus('#ps-ltl-add-event');
await page.keyboard.press('Enter');
await wait(350);
pt = await part(); v = await view(); a = await active();
ok((await item(tl.id)).plan.events.length === 4 && pt && pt.kind === 'event' && pt.idx === 3 && v.tab === 'label' &&
   a && a.id === 'ps-ltl-ev-name-3' && a.whole,
   'Add event adds one and opens it on Label, its name selected for typing');
await page.keyboard.type('Blood draw');
await wait(250);
ok((await item(tl.id)).plan.events[3].name === 'Blood draw' && (await view()).title === 'Event - Blood draw', 'typed straight over');
await undo(2);
ok((await item(tl.id)).plan.events.length === 3 && !(await part()) && (await view()).title === 'Timeline' && errors.length === 0,
   'Undo past the Add closes its panel and shows the timeline');
await page.focus('#ps-lviewport');
await page.keyboard.press('Enter');
await wait(250);
a = await active();
ok(a && a.inPanel && a.id === 'ps-gp-tab-timeline', 'Enter on the figure lands on the panel\'s own tab');

console.log('case 10: double-clicks still edit on the figure');
let lab = await at(tl.id, 'lay-ev-label', 'Assessments');
await page.mouse.dblclick(lab.x, lab.y);
await wait(400);
ok(await page.evaluate(id => { const f = document.querySelector('.ps-litem[data-item-id="' + id + '"] input.ps-ltl-edit'); return !!f && document.activeElement === f && f.value === 'Assessments'; }, tl.id),
   'a double-click on a name opens a field over it');
pt = await part();
ok(pt && pt.kind === 'event' && pt.idx === 1 && (await view()).tab === 'label', 'and that event is the open part, on Label');
await page.keyboard.press(mod + '+a');
await page.keyboard.type('Visits');
await page.keyboard.press('Enter');
await wait(350);
ok((await item(tl.id)).plan.events[1].name === 'Visits' &&
   await page.evaluate(() => document.getElementById('ps-ltl-ev-name-1').value === 'Visits') && (await view()).title === 'Event - Visits',
   'Enter keeps the name, on the figure and in the panel');
const wk20 = await axisAt(tl.id, 20);
await page.mouse.dblclick(wk20.x, wk20.y);
await wait(450);
await page.keyboard.type('Unblinding');
await page.keyboard.press('Enter');
await wait(350);
it = await item(tl.id);
pt = await part();
ok(it.plan.events.length === 4 && it.plan.events[3].when === '20' && it.plan.events[3].name === 'Unblinding',
   'a double-click on the line adds an event at week 20, named where it stands');
ok(pt && pt.kind === 'event' && pt.idx === 3 && (await view()).title === 'Event - Unblinding', 'and the new event is the open part');

console.log('case 11: the hand-built kind works the same way');
await page.evaluate(() => window.PS_SHELL.runCommand('insert-timeline'));
await wait(450);
const free = (await items()).find(i => i.kind === 'timeline' && !i.plan);
p = await panel(); v = await view();
ok(v.kind === 'free' && v.title === 'Timeline' && v.tabs.join('|') === 'Timeline|Parts|Position' && v.row === 'add | text color labels' &&
   v.strips.join() === 'add' && p.addTick && !p.addEvent && !p.table && !p.ends && p.height <= p.room,
   'its panel: Timeline, Parts, Position; Add, then Text, Color and Labels; Add tick and Add band in the strip (' + p.height + ' px, two layers)');
ok(await page.evaluate(() => document.querySelectorAll('#ps-ltl-ticks, #ps-ltl-bands').length === 0), 'no lists of every tick and band');
let tk = await at(free.id, 'lay-tick', 1);
await page.mouse.click(tk.x, tk.y);
await wait(300);
pt = await part();
p = await panel(); v = await view();
ok(pt && pt.kind === 'tick' && pt.idx === 1 && v.title === 'Tick - Step 1' && v.back && v.trash === 'Delete Step 1' && p.halo === 1 &&
   v.tabs.join('|') === 'Tick|Label' && v.tab === 'tick' && v.row === 'place | width' && v.chip === 'place' &&
   await page.evaluate(() => document.querySelector('#ps-ltl-part [data-ltl-tick="pos"]').value === '33'),
   'a click on a tick opens that tick: Tick - Step 1, on Place, at 33 percent of the line');
await page.fill('#ps-ltl-part [data-ltl-tick="pos"]', '50');
await page.keyboard.press('Enter');
await wait(300);
await tab('label');
ok(await page.evaluate(() => document.getElementById('ps-ltl-tick-label-1').value === 'Step 1' &&
       !!document.querySelector('#ps-ltl-part [data-ltl-tick="sub"]')) && (await view()).scope.join('|') === 'This name*|All text',
   'Label: its label, a second label, and Applies to this name or all text');
await page.fill('#ps-ltl-tick-label-1', 'Surgery');
await wait(200);
it = await item(free.id);
ok(it.ticks[1].label === 'Surgery' && Math.abs(it.ticks[1].pos - 0.5) < 1e-9 && (await view()).title === 'Tick - Surgery',
   'its label and its place are typed there');
await page.fill('#ps-ltl-part [data-gp-text="sizenum"]', '15');
await page.keyboard.press('Tab');
await wait(250);
await page.click('#ps-ltl-part [data-gp-text="bold"]');
await wait(250);
await page.click('#ps-ltl-part [data-gp-text="italic"]');
await wait(250);
await page.click('#ps-ltl-part [data-ltl-tick="textink"][data-color="#902634"]');
await wait(250);
it = await item(free.id);
const tickLook = role => page.evaluate(([id, role]) => {
    const n = Array.from(document.querySelectorAll('.ps-litem[data-item-id="' + id + '"] [data-role="' + role + '"]'))
        .find(x => x.getAttribute('data-idx') === (role === 'lay-tick-label' ? '1' : '0') && x.getAttribute('data-part') !== 'sub');
    return n ? [n.getAttribute('font-size'), n.getAttribute('font-weight'), n.getAttribute('font-style') || '', n.getAttribute('fill')].join(' ') : '';
}, [free.id, role]);
ok(it.ticks[1].size === 15 && it.ticks[1].bold === true && it.ticks[1].italic === true && it.ticks[1].text === '#902634' &&
   (await tickLook('lay-tick-label')) === '15 600 italic #902634' && it.ticks[0].size === undefined,
   'a tick\'s label takes a size, bold, italic and a color of its own (15 600 italic #902634), and its neighbour does not');
await tab('tick');
await chip('width');
await page.fill('#ps-ltl-part [data-ltl-tick="width"]', '3');
await wait(250);
ok((await item(free.id)).ticks[1].width === 3, 'Width: this tick\'s own, typed');
await page.click('#ps-ltl-part [data-ltl-tick="widthusual"]');
await wait(250);
ok((await item(free.id)).ticks[1].width === undefined, 'and Same as the other ticks takes it off again');
const ln = await page.evaluate(id => {
    const r = document.querySelector('.ps-litem[data-item-id="' + id + '"] .ps-ltl-line-hit').getBoundingClientRect();
    return { x: r.left + r.width * 0.2, y: r.top + r.height / 2 };
}, free.id);
await page.mouse.click(ln.x, ln.y);
await wait(300);
pt = await part(); v = await view();
ok(pt && pt.kind === 'line' && v.title === 'Line' && v.tabs.length === 0 && v.row === 'width ticks ends' && !v.trash && v.back,
   'a click on the bare line, between two ticks, opens the line: Width, Ticks and Ends, no tab row');
await page.click('#ps-ltl-back');
await wait(250);
await page.click('#ps-ltl-add-band');
await wait(350);
pt = await part();
v = await view(); a = await active();
ok((await item(free.id)).bands.length === 1 && pt && pt.kind === 'band' && pt.idx === 0 && v.title === 'Band - Phase' &&
   v.tabs.join('|') === 'Band|Label' && v.tab === 'label' && a && a.id === 'ps-ltl-band-label-0' && a.whole,
   'Add band adds one and opens it on Label, its name selected');
await page.keyboard.type('Dosing');
await wait(250);
ok(await page.evaluate(() => document.querySelector('#ps-ltl-part [data-gp-text="bold"]').getAttribute('aria-pressed') === 'true') &&
   (await drawn(free.id, 'lay-band-label', 0, 'font-weight')) === '600',
   'a band\'s name is bold to begin with, and B says so');
await page.click('#ps-ltl-part [data-gp-text="bold"]');
await wait(250);
ok((await item(free.id)).bands[0].bold === false && (await drawn(free.id, 'lay-band-label', 0, 'font-weight')) === '400',
   'B switches it off for this band');
await page.click('#ps-ltl-part [data-gp-text="bold"]');
await wait(250);
ok((await item(free.id)).bands[0].bold === undefined, 'and on again leaves nothing stored (bold is its usual)');
await tab('band');
await chip('between');
await page.selectOption('#ps-ltl-part [data-ltl-band="b"]', '3');
await wait(250);
it = await item(free.id);
ok(it.bands[0].a === 0 && it.bands[0].b === 3 && it.bands[0].label === 'Dosing' && (await view()).row === 'between | fill',
   'Band: Between and Fill; its ticks and its label are set');
await page.click('#ps-ltl-back');
await wait(250);
let bd = await at(free.id, 'lay-band', 0, 0.3);
await page.mouse.click(bd.x, bd.y);
await wait(400);
pt = await part();
ok(pt && pt.kind === 'band' && !(await pop()) && (await view()).tab === 'band', 'a click on the band opens the band, on its own tab, with no color card');
await chip('fill');
await page.click('#ps-ltl-part [data-ltl-band="fillto"][data-color="#e9f4df"]');
await wait(250);
ok((await item(free.id)).bands[0].fill === '#e9f4df' && (await view()).picker && (await view()).scope.join('|') === 'Dosing*|All bands',
   'its fill is one click, the picker is docked, and Applies to offers all bands');
// (the band now covers the line from end to end, so the hook is the way to it)
await page.evaluate(id => window.PS_SHELL.selectTimelinePart(id, 'line', -1), free.id);
await wait(250);
pt = await part();
ok(pt && pt.kind === 'line' && (await view()).title === 'Line', 'the line opens again');
await chip('ends');
await page.click('#ps-ltl-part [data-ltl-ends="arrow"]');
await wait(250);
await chip('ticks');
await page.fill('#ps-ltl-tickl-num', '20');
await page.dispatchEvent('#ps-ltl-tickl-num', 'change');
await wait(250);
await chip('width');
await page.click('#ps-ltl-part [data-ltl-lw="set"][data-v="2.5"]');
await wait(250);
it = await item(free.id);
ok(it.ends === 'arrow' && it.tickLen === 20 && it.width === 2.5, 'Ends, Ticks and a Width preset change the line');
await page.focus('#ps-lviewport');
await page.keyboard.press('Escape');
await wait(250);
await page.evaluate(id => window.PS_SHELL.selectTimelinePart(id, 'tick', 0), free.id);
await wait(250);
await page.click('#ps-ltl-part [data-ltl-tick="remove"]');
await wait(350);
it = await item(free.id);
ok(it.ticks.length === 3 && it.bands.length === 0 && !(await part()), 'Delete, in the title bar, removes the tick and the band that touched it');
await undo();

console.log('case 12: the dashed box stays on the page; several timelines show the shared look');
m = await at(tl.id, 'lay-ev', 0);
await page.mouse.click(m.x, m.y);
await wait(300);
ok((await panel()).halo === 1, 'an event is open and marked');
const svg = (await page.evaluate(() => window.PS_SHELL.exportSource('white'))).svg;
ok(svg.indexOf('lay-part-halo') === -1 && svg.indexOf('stroke-dasharray') === -1 && svg.indexOf('ps-ltl-part-halo') === -1,
   'the exported file carries no dashed box');
await page.evaluate(ids => window.PS_SHELL.selectLayoutItems(ids), [tl.id, free.id]);
await wait(300);
p = await panel(); v = await view();
ok(!(await part()) && p.halo === 0 && v.kind === 'many' && v.title === '2 timelines' && v.tabs.length === 0 && !v.back && !v.trash,
   'two timelines selected: one panel, 2 timelines, no part and no tabs');
ok(v.row === 'text color width ticks ends labels' && v.chip === 'text' && p.size && !p.addEvent && !p.addTick && p.posX && !p.page,
   'the look they share (Text, Color, Width, Ticks, Ends, Labels), their position, and no Add buttons');
await page.evaluate(id => window.PS_SHELL.selectLayoutItems([id]), tl.id);
await wait(250);
ok(!(await part()) && (await view()).title === 'Timeline', 'back on one timeline, no part is left open from before');
const text = await page.evaluate(() => window.PS_SHELL.projectText());
ok(text.indexOf('lay-part-halo') === -1 && text.indexOf('"part"') === -1, 'and a saved project holds nothing about which part was open');

console.log('case 13: the face that is clicked says which tab opens');
lab = await at(tl.id, 'lay-ev-label', 'Follow-up visit');
await page.mouse.click(lab.x, lab.y);
await wait(300);
pt = await part(); v = await view();
ok(pt && pt.kind === 'event' && pt.idx === 2 && v.tab === 'label' && v.title === 'Event - Follow-up visit', 'a click on an event\'s name opens Label');
m = await at(tl.id, 'lay-ev', 2);
await page.mouse.click(m.x, m.y);
await wait(300);
v = await view();
ok((await part()).idx === 2 && v.tab === 'mark', 'a click on its mark, the same event, turns to Mark');
const br = await page.evaluate(id => {
    const n = document.querySelector('.ps-litem[data-item-id="' + id + '"] [data-role="lay-ev"][data-occ="-1"]');
    if (!n) return null;
    const r = n.getBoundingClientRect();
    return { x: r.left + r.width * 0.37, y: r.top + r.height / 2, idx: Number(n.getAttribute('data-idx')) };
}, tl.id);
await page.mouse.click(br.x, br.y);
await wait(300);
pt = await part(); v = await view();
ok(pt && pt.kind === 'event' && pt.idx === br.idx && v.tab === 'mark' && v.chip === 'line' && v.strips.join() === 'line' &&
   v.row === 'when group | shape color size line',
   'a click on the bracket of the event that repeats opens Mark with Line');
await page.click('#ps-ltl-part [data-ltl-ev="linewset"][data-v="2.5"]');
await wait(250);
ok((await item(tl.id)).plan.events[br.idx].lineW === 2.5 && (await drawn(tl.id, 'lay-ev-bracket', br.idx, 'stroke-width')) === '2.5',
   'and a Line preset thickens the bracket');
await undo();
ph = await at(tl.id, 'lay-phase', 1);
await page.mouse.click(ph.x, ph.y);
await wait(350);
pt = await part(); v = await view();
ok(pt && pt.kind === 'phase' && pt.idx === 1 && v.tab === 'phase', 'a click on a block opens Phase');
const above = await at(tl.id, 'lay-phase-label', 0);
ok(!!above, '(Screening is too narrow for its name, which stands above it)');
if (above) {
    await page.mouse.click(above.x, above.y);
    await wait(350);
    pt = await part(); v = await view();
    ok(pt && pt.kind === 'phase' && pt.idx === 0 && v.tab === 'label', 'a click on a phase\'s name above its block opens Label');
}
const n2 = await at(tl.id, 'lay-axis-label', 3);
await page.mouse.click(n2.x, n2.y);
await wait(300);
ok((await part()).kind === 'axis' && (await view()).tab === 'numbers', 'a click on a number under the axis opens Numbers');

console.log('case 14: a name has a size, bold, italic and a color of its own');
await page.evaluate(id => window.PS_SHELL.selectTimelinePart(id, 'phase', 3), tl.id);
await wait(250);
await tab('label');
v = await view();
ok(v.scope.join('|') === 'This name*|All text' &&
   await page.evaluate(() => document.getElementById('ps-ltl-ph-name-3').value === 'Follow-up' &&
       document.querySelector('#ps-ltl-part [data-gp-text="sizenum"]').value === '' &&
       Number(document.querySelector('#ps-ltl-part [data-gp-text="sizenum"]').placeholder) === 10 &&
       document.querySelector('#ps-ltl-part [data-gp-text="bold"]').getAttribute('aria-pressed') === 'true' &&
       document.querySelector('#ps-ltl-part [data-gp-text="italic"]').getAttribute('aria-pressed') === 'false' &&
       document.querySelector('#ps-ltl-part [data-cc-auto]').getAttribute('aria-pressed') === 'true'),
   'a phase\'s Label: its name, the usual size named in a blank field, bold on, italic off, color on Auto');
const nameLook = (role, idx) => page.evaluate(([id, role, idx]) => {
    const n = Array.from(document.querySelectorAll('.ps-litem[data-item-id="' + id + '"] [data-role="' + role + '"]'))
        .find(x => Number(x.getAttribute('data-idx')) === idx);
    return n ? [n.getAttribute('font-size'), n.getAttribute('font-weight'), n.getAttribute('font-style') || 'upright', n.getAttribute('fill')].join(' ') : '';
}, [tl.id, role, idx]);
const h0 = (await item(tl.id)).h;
await page.fill('#ps-ltl-part [data-gp-text="sizenum"]', '13');
await page.keyboard.press('Tab');
await wait(300);
await page.click('#ps-ltl-part [data-gp-text="bold"]');
await wait(250);
await page.click('#ps-ltl-part [data-gp-text="italic"]');
await wait(250);
await page.click('#ps-ltl-part [data-ltl-ph="textink"][data-color="#902634"]');
await wait(250);
let phs = (await item(tl.id)).plan.phases;
ok(phs[3].size === 13 && phs[3].bold === false && phs[3].italic === true && phs[3].text === '#902634' &&
   (await nameLook('lay-phase-name', 3)) === '13 400 italic #902634',
   'size 13, bold off, italic on and a red of its own, stored and drawn (13 400 italic #902634)');
ok(phs[1].size === undefined && phs[1].bold === undefined && (await nameLook('lay-phase-name', 1)).indexOf('10 600 upright') === 0,
   'the other phases keep the usual 10 and bold');
ok((await item(tl.id)).h >= h0, 'the blocks grew to hold the larger name (the timeline is ' + (await item(tl.id)).h + ' px tall, was ' + h0 + ')');
await slide('[data-gp-text="size"]', 11.5);
await wait(250);
ok((await item(tl.id)).plan.phases[3].size === 11.5 && (await nameLook('lay-phase-name', 3)).indexOf('11.5 ') === 0, 'the slider sets the size too');
await page.fill('#ps-ltl-part [data-gp-text="sizenum"]', '');
await page.keyboard.press('Tab');
await wait(250);
await page.click('#ps-ltl-part [data-gp-text="bold"]');
await wait(200);
await page.click('#ps-ltl-part [data-gp-text="italic"]');
await wait(200);
await page.click('#ps-ltl-part [data-cc-auto]');
await wait(250);
const back3 = (await item(tl.id)).plan.phases[3];
ok(back3.size === undefined && back3.bold === undefined && back3.italic === undefined && back3.text === undefined &&
   (await nameLook('lay-phase-name', 3)).indexOf('10 600 upright') === 0,
   'a blank size, B, I and Auto put it back, and nothing of its own is left stored');
await page.evaluate(id => window.PS_SHELL.selectTimelinePart(id, 'event', 2), tl.id);
await wait(250);
await gp({ tab: 'label' });
await wait(200);
ok(await page.evaluate(() => document.querySelector('#ps-ltl-part [data-gp-text="bold"]').getAttribute('aria-pressed') === 'false' &&
       Number(document.querySelector('#ps-ltl-part [data-gp-text="sizenum"]').placeholder) === 11),
   'an event\'s name is plain to begin with, at the timeline\'s 11');
await page.click('#ps-ltl-part [data-gp-text="bold"]');
await wait(250);
await page.fill('#ps-ltl-part [data-gp-text="sizenum"]', '14');
await page.keyboard.press('Tab');
await wait(300);
const e2 = (await item(tl.id)).plan.events[2];
ok(e2.bold === true && e2.size === 14 && (await nameLook('lay-ev-label', 2)).indexOf('14 600 upright') === 0,
   'B and a size of 14 are its own (drawn 14 600)');

console.log('case 15: Applies to turns a change to one part into a change to all of its kind');
await page.evaluate(id => window.PS_SHELL.selectTimelinePart(id, 'phase', 3), tl.id);
await wait(250);
await tab('phase');
await chip('fill');
v = await view();
ok(v.scope.join('|') === 'Follow-up*|All phases' && !(await gp()).all, 'Fill: Applies to Follow-up, or all phases; this phase to begin with');
const fills0 = (await item(tl.id)).plan.phases.map(x => x.fill);
await page.click('#ps-ltl-part [data-gp-scope="all"]');
await wait(250);
ok((await view()).scope.join('|') === 'Follow-up|All phases*' && (await gp()).all && (await view()).picker, 'one click on All phases, and the switch says so');
await page.click('#ps-ltl-part [data-ltl-ph="fillto"][data-color="#5bb1ba"]');
await wait(300);
ok((await item(tl.id)).plan.phases.every(x => x.fill === '#5bb1ba') &&
   await page.evaluate(id => Array.from(document.querySelectorAll('.ps-litem[data-item-id="' + id + '"] [data-role="lay-phase"]')).every(n => n.getAttribute('fill') === '#5bb1ba'), tl.id),
   'a fill then lands on every phase');
await undo();
ok((await item(tl.id)).plan.phases.map(x => x.fill).join() === fills0.join() && new Set(fills0).size > 1,
   'and ONE Undo gives each phase its own fill back');
await chip('corner');
ok((await view()).scope.join('|') === 'Follow-up*|All phases' && !(await gp()).all, 'Corner has its own switch, still on this phase');
await page.click('#ps-ltl-part [data-gp-scope="all"]');
await wait(200);
await page.fill('#ps-ltl-part [data-ltl-ph="cornernum"]', '40');
await page.keyboard.press('Tab');
await wait(300);
ok((await item(tl.id)).plan.phases.every(x => x.corner === 40), 'with All phases, a corner of 40 is every phase\'s');
await undo();
ok((await item(tl.id)).plan.phases.every(x => x.corner === undefined), 'one Undo takes it off them all');
await page.click('#ps-ltl-part [data-gp-scope="this"]');
await wait(200);
await chip('fill');
ok((await gp()).all, 'back on Fill, its switch is where it was left (All phases)');
await page.click('#ps-ltl-part [data-gp-scope="this"]');
await wait(200);
await chip('when');
ok((await view()).scope.length === 0, 'When has no Applies to');
await page.evaluate(id => window.PS_SHELL.selectTimelinePart(id, 'event', 0), tl.id);
await wait(250);
await gp({ tab: 'mark', chip: 'shape' });
await wait(200);
v = await view();
ok(v.scope.join('|') === 'Allocation*|All events', 'an event\'s Shape: Applies to Allocation, or all events');
const marks0 = (await item(tl.id)).plan.events.map(x => x.marker || 'tick');
await page.click('#ps-ltl-part [data-gp-scope="all"]');
await wait(200);
await page.click('#ps-ltl-part [data-ltl-ev="marker"][data-v="triangle"]');
await wait(300);
ok((await item(tl.id)).plan.events.every(x => x.marker === 'triangle'), 'with All events, the triangle is every event\'s mark');
await undo();
ok((await item(tl.id)).plan.events.map(x => x.marker || 'tick').join() === marks0.join() && new Set(marks0).size > 1,
   'one Undo gives each its own mark back');
await page.click('#ps-ltl-part [data-gp-scope="this"]');
await wait(200);
await chip('size');
await page.click('#ps-ltl-part [data-gp-scope="all"]');
await wait(200);
await page.fill('#ps-ltl-part [data-ltl-ev="lennum"]', '14');
await page.keyboard.press('Tab');
await wait(300);
ok((await item(tl.id)).plan.events.every(x => x.len === 14), 'Size, all events: a length of 14 on every mark');
await page.click('#ps-ltl-part [data-ltl-ev="usual"]');
await wait(300);
ok((await item(tl.id)).plan.events.every(x => x.len === undefined), 'and Usual size takes it off every mark');
await page.click('#ps-ltl-part [data-gp-scope="this"]');
await wait(200);
// All text: the timeline's own text. Event 2 still has a size of 14 and
// bold from case 14; a phase gets a color of its own first.
await page.evaluate(id => window.PS_SHELL.selectTimelinePart(id, 'phase', 1), tl.id);
await wait(250);
await gp({ tab: 'label' });
await wait(200);
await page.click('#ps-ltl-part [data-ltl-ph="textink"][data-color="#597b2f"]');
await wait(250);
ok((await item(tl.id)).plan.phases[1].text === '#597b2f' && (await item(tl.id)).plan.events[2].size === 14,
   '(one phase has a green name, one event a size of 14)');
const line0 = (await item(tl.id)).color;
await page.click('#ps-ltl-part [data-gp-scope="all"]');
await wait(250);
ok((await view()).scope.join('|') === 'This name|All text*' &&
   await page.evaluate(() => document.querySelector('#ps-ltl-part [data-gp-text="sizenum"]').value === '11'),
   'Label, All text: the size shown is the timeline\'s own, 11');
await page.fill('#ps-ltl-part [data-gp-text="sizenum"]', '12');
await page.keyboard.press('Tab');
await wait(300);
it = await item(tl.id);
ok(it.fontSize === 12 && it.plan.events.every(x => x.size === undefined) && it.plan.phases.every(x => x.size === undefined) &&
   (await nameLook('lay-ev-label', 2)).indexOf('12 ') === 0,
   'a size of 12 is the timeline\'s text size, and no name keeps a size of its own');
await page.click('#ps-ltl-part [data-ltl-ph="textink"][data-color="#902634"]');
await wait(300);
it = await item(tl.id);
ok(it.textColor === '#902634' && it.color === line0 && it.plan.phases.every(x => x.text === undefined) && it.plan.events.every(x => x.text === undefined),
   'a color for all text is the timeline\'s text color; no name keeps its own, and the timeline\'s color is untouched');
ok((await drawn(tl.id, 'lay-axis-tick', null, 'stroke')) === line0 && (await nameLook('lay-ev-label', 2)).split(' ')[3] === '#902634' &&
   (await drawn(tl.id, 'lay-row-label', null, 'fill')) === '#902634',
   'drawn: the names and the group names are red, the line and its ticks are not');
await page.click('#ps-ltl-part [data-cc-auto]');
await wait(300);
it = await item(tl.id);
ok(it.textColor === undefined && (await nameLook('lay-ev-label', 2)).split(' ')[3] === line0, 'Auto: the names follow the timeline\'s color again');
await page.click('#ps-ltl-part [data-gp-text="italic"]');
await wait(300);
it = await item(tl.id);
ok(it.plan.events.every(x => x.italic === true) && it.plan.phases.every(x => x.italic === true), 'I, for all text, sets every name in italics');
await undo();
ok((await item(tl.id)).plan.events.every(x => x.italic === undefined), 'and one Undo takes them all back');
await page.click('#ps-ltl-part [data-gp-scope="this"]');
await wait(200);
await page.fill('#ps-ltl-part [data-gp-text="sizenum"]', '');
await page.keyboard.press('Tab');
await wait(200);
await gp({ scope: 'all' });
await wait(150);
await page.fill('#ps-ltl-part [data-gp-text="sizenum"]', '11');
await page.keyboard.press('Tab');
await wait(250);
await gp({ scope: 'this' });
await wait(150);
ok((await item(tl.id)).fontSize === 11, '(the text size is 11 again)');

console.log('case 16: every view shows one strip, the pressed button\'s, and fits the window');
const viewsOf = [
    [tl.id, null, 0, 'timeline', [['timeline', ['add', 'table', 'text', 'color']], ['parts'], ['position']]],
    [tl.id, 'event', 1, 'event', [['mark', ['when', 'group', 'shape', 'color', 'size', 'line']], ['label']]],
    [tl.id, 'phase', 3, 'phase', [['phase', ['when', 'group', 'fill', 'corner']], ['label']]],
    [tl.id, 'row', 0, 'row', [['group', ['name', 'order']]]],
    [tl.id, 'axis', -1, 'axis', [['axis', ['range', 'step', 'unit', 'breaks']], ['line', ['width', 'ticks', 'ends']], ['numbers']]],
    [free.id, null, 0, 'free', [['timeline', ['add', 'text', 'color', 'labels']], ['parts'], ['position']]],
    [free.id, 'tick', 1, 'tick', [['tick', ['place', 'width']], ['label']]],
    [free.id, 'line', -1, 'line', [['line', ['width', 'ticks', 'ends']]]]
];
let seen = 0, wrong = [], tallest = 0, most = 0;
for (const [id, kind, idx, want, tabsOf] of viewsOf) {
    await page.evaluate(([id, kind, idx]) => window.PS_SHELL.selectTimelinePart(id, kind, idx), [id, kind, idx]);
    await wait(150);
    for (const [t, chips] of tabsOf) {
        for (const c of (chips || [null])) {
            const g2 = await gp(c ? { tab: t, chip: c } : { tab: t });
            await wait(120);
            v = await view(); p = await panel();
            seen++;
            tallest = Math.max(tallest, p.height); most = Math.max(most, p.controls);
            const one = c ? (v.strips.join() === c && v.chip === c) : v.strips.length === 0;
            if (!(g2 && g2.kind === want && v.kind === want && v.tab === (tabsOf.length > 1 ? t : '') && one &&
                  v.chips.join() === (chips || []).join() && p.height <= p.room && p.controls <= 40))
                wrong.push(want + '.' + t + (c ? '.' + c : '') + ' [' + v.strips.join() + '] ' + p.height + 'px ' + p.controls);
        }
    }
}
ok(wrong.length === 0, seen + ' views of eight kinds: each shows its own buttons and exactly one strip, the pressed button\'s' +
   (wrong.length ? ' (not so: ' + wrong.join('; ') + ')' : ''));
ok(tallest <= (await panel()).room && most <= 40, 'the tallest is ' + tallest + ' px in a ' + (await panel()).room + ' px panel, the fullest has ' + most + ' controls (the old panel: 2,192 px, 101)');

ok(errors.length === 0, 'no page errors' + (errors.length ? ' (' + errors[0] + ')' : ''));
await browser.close();
if (failures) { console.log(failures + ' failure(s)'); process.exit(1); }
console.log('layout-timeline-parts-check: PASS');
