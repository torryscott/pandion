// The Layouts side panel shows what is selected and nothing else (Nov 2026;
// Torry: "the options are a little overwhelming"). One click on a timeline
// used to show 101 controls in a panel 2,192 px tall, the timeline's own
// settings starting 732 px down under Page and Guides. Now:
//   (1) with any item selected, Page and Guides step aside; a click on the
//       empty page, Escape or the Page and guides button brings them back;
//   (2) a timeline as a whole gets a short panel that fits a laptop window:
//       a hint, the Add buttons, text size, color, the table, and two folds
//       (Parts, Position and size);
//   (3) a click on a mark opens that event alone, with a way back, and a
//       dashed box marks it on the figure; the fields edit it;
//   (4) a mark dragged along the line keeps its panel, and When follows;
//   (5) a click on a phase opens the phase (no color card on the way);
//   (6) a click on a group name opens the group: rename, move, delete;
//   (7) a click on the axis opens the axis: unit, range, breaks, and the
//       line's look folded under it;
//   (8) Escape from the figure closes the part, then the selection; Delete
//       with a part open removes the part and leaves the timeline;
//   (9) the Parts list is the keyboard's way to a part, and the way back
//       returns to it;
//   (10) a double-click still edits a name where it stands, and on the line
//        still adds an event, whose panel is then the open one;
//   (11) the hand-built kind works the same: a tick, a band, the line;
//   (12) the dashed box never reaches a file; a timeline among other
//        selected items shows only the look they share.
// CONTROL: on the page before this work case 1 is red at its second check
// (Page and Guides stay on top of a selected box) and the run stops at the
// Page and guides button, which that page does not have. Its panel for the
// same timeline was 2,192 px tall with 101 controls.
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
// The panel as a person meets it: what is on screen, how many controls,
// how tall. A control inside a closed fold is not on screen.
const panel = () => page.evaluate(() => {
    const pane = document.getElementById('ps-inspector-layout'), rail = document.getElementById('ps-settings-panel');
    const shown = c => {
        if (!c.getClientRects().length) return false;
        // inside a closed fold (its own heading is outside it)
        const from = c.tagName === 'SUMMARY' ? c.parentElement.parentElement : c.parentElement;
        return !(from && from.closest && from.closest('details:not([open])'));
    };
    const on = id => { const n = document.getElementById(id); return !!n && shown(n); };
    const ctl = Array.from(pane.querySelectorAll('input,select,button,textarea,summary')).filter(shown);
    const title = document.getElementById('ps-ltl-title');
    return { controls: ctl.length, height: pane.scrollHeight, room: rail.clientHeight,
             page: on('ps-lpage'), guides: on('ps-lsnap'), pageBack: on('ps-layout-show-page'),
             layers: on('ps-layout-layers'), back: on('ps-ltl-back'),
             title: title && shown(title) ? title.textContent : '',
             sub: document.getElementById('ps-inspector-subtitle').textContent,
             hint: on('ps-ltl-hint'), addEvent: on('ps-ltl-add-event'), addTick: on('ps-ltl-add-tick'),
             table: on('ps-ltl-edit-table'), size: on('ps-ltl-size'), posX: on('ps-ctx-lx'),
             partsFold: on('ps-ltl-partsfold'), ends: !!Array.from(document.querySelectorAll('[data-ltl-ends]')).filter(shown).length,
             unit: on('ps-ltl-ax-unit'),
             halo: document.querySelectorAll('.ps-litem [data-role="lay-part-halo"]').length };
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
ok(p.page && p.guides && !p.pageBack && p.layers, 'nothing selected: the panel is the page, the guides and the layers');
await page.evaluate(() => window.PS_SHELL.runCommand('insert-box'));
await wait(400);
p = await panel();
ok(!p.page && !p.guides, 'a box selected: Page and Guides are gone from the panel (still there = control red)');
ok(p.pageBack && p.posX && p.layers, 'its position, the layers and a Page and guides button are there');
let spot = await emptySpot();
await page.mouse.click(spot.x, spot.y);
await wait(300);
p = await panel();
ok(p.page && p.guides && !p.pageBack && (await sel()).length === 0, 'a click on the empty page brings them back');
const boxId = (await items())[0].id;
await page.evaluate(id => window.PS_SHELL.selectLayoutItems([id]), boxId);
await wait(250);
await page.focus('#ps-layout-show-page');
await page.keyboard.press('Enter');
await wait(300);
p = await panel();
ok(p.page && (await sel()).length === 0 &&
   await page.evaluate(() => document.activeElement && document.activeElement.id === 'ps-lpage'),
   'so does the Page and guides button, and the keyboard lands on the page size');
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

console.log('case 2: a timeline as a whole gets a short panel');
const tl = await addFromWizard('clinical');
ok(tl && tl.plan && tl.plan.events.length === 3 && tl.plan.phases.length === 4 && tl.plan.rows.length === 2,
   'the clinical study preset: three events, four phases, two groups');
p = await panel();
ok(p.height <= p.room, 'the whole panel fits the window without scrolling (' + p.height + ' px in ' + p.room + '; it was 2,192)');
// Sixteen of them are the color row: the chip that opens the picker, the
// three inks and the charts' standard twelve.
ok(p.controls <= 32, p.controls + ' controls on screen (it was 101)');
ok(p.hint && p.addEvent && p.size && p.table && p.partsFold && !p.back && p.title === 'Timeline' && p.sub === 'Timeline',
   'a hint, the Add buttons, text size, color, Edit as a table, and the Parts fold');
ok(!p.page && !p.posX && !p.unit && !p.ends,
   'no Page, and position, the axis and the line are not laid out in the open');
ok(await page.evaluate(() => document.querySelectorAll('#ps-ltl-events, #ps-ltl-phases, #ps-ltl-rows').length === 0),
   'the lists of every event, phase and group are gone from the panel');
await page.click('#ps-layout-pos-section > summary');
await wait(200);
p = await panel();
ok(p.posX, 'Position and size opens from its heading');
await page.fill('#ps-ctx-lw', '6');
await page.dispatchEvent('#ps-ctx-lw', 'change');
await wait(300);
ok(Math.round((await item(tl.id)).w) === 576, 'and a typed width of 6 in still resizes the timeline');
await page.click('#ps-layout-pos-section > summary');
await wait(200);
ok(!(await panel()).posX, 'and it folds again');
await page.evaluate(id => { window.PS_SHELL.chart().items.find(i => i.id === id).w = 700; window.PS_SHELL.selectLayoutItems([id]); }, tl.id);
await wait(300);

console.log('case 3: a click on a mark opens that event alone');
let m = await at(tl.id, 'lay-ev', 0);
await page.mouse.click(m.x, m.y);
await wait(300);
let pt = await part();
p = await panel();
ok(pt && pt.kind === 'event' && pt.idx === 0 && pt.id === tl.id, 'the open part is the first event');
ok((await sel()).join() === tl.id, 'the timeline is still the selected item');
ok(p.back && p.title === 'Event' && p.sub === 'Timeline, event' && !p.hint && !p.addEvent && !p.partsFold && !p.layers && !p.pageBack,
   'the panel is the event and a way back: no Add buttons, no folds, no layers');
ok(p.controls <= 32 && p.height <= p.room, p.controls + ' controls, ' + p.height + ' px');
ok(await page.evaluate(() => document.getElementById('ps-ltl-ev-name-0').value === 'Randomization' &&
       document.querySelector('#ps-ltl-part [data-ltl-ev="when"]').value === '0' &&
       document.querySelector('#ps-ltl-part [data-ltl-ev="marker"][aria-pressed="true"]').getAttribute('data-v') === 'arrow'),
   'it shows the name Randomization, week 0 and the arrow');
ok(p.halo === 1 && inside(await haloBox(tl.id), m), 'a dashed box on the figure marks the event');
ok(!(await pop()), 'and nothing else opened');
await page.fill('#ps-ltl-ev-name-0', 'Allocation');
await wait(250);
ok((await item(tl.id)).plan.events[0].name === 'Allocation' && !!(await at(tl.id, 'lay-ev-label', 'Allocation')),
   'typing a name renames it on the figure as it is typed');
const x0 = (await at(tl.id, 'lay-ev', 0)).x;
await page.fill('#ps-ltl-part [data-ltl-ev="when"]', '4');
await page.keyboard.press('Tab');
await wait(300);
ok((await item(tl.id)).plan.events[0].when === '4' && (await at(tl.id, 'lay-ev', 0)).x > x0 + 20,
   'a typed time moves its mark');
ok(await page.evaluate(() => { const a = document.activeElement; return !!a && a.isConnected && a.getAttribute('data-ltl-ev') === 'marker'; }),
   'and Tab went on to the next control (the fields were not rebuilt under it)');
await page.click('#ps-ltl-part [data-ltl-ev="marker"][data-v="diamond"]');
await wait(250);
await page.click('#ps-ltl-part [data-ltl-ev="ink"][data-color="#902634"]');
await wait(250);
let ev = (await item(tl.id)).plan.events[0];
ok(ev.marker === 'diamond' && ev.color === '#902634' &&
   await page.evaluate(() => document.querySelector('#ps-ltl-part [data-ltl-ev="marker"][data-v="diamond"]').getAttribute('aria-pressed') === 'true' &&
       document.activeElement && document.activeElement.getAttribute('data-color') === '#902634'),
   'a mark and a color are one click each, and the button pressed keeps the keyboard');
await page.selectOption('#ps-ltl-part [data-ltl-ev="row"]', 'Placebo');
await wait(300);
ok((await item(tl.id)).plan.events[0].row === 'Placebo' &&
   await page.evaluate(() => document.querySelector('#ps-ltl-part [data-ltl-ev="row"]').value === 'Placebo') &&
   (await part()).idx === 0 && (await panel()).halo === 1,
   'Row moves it to a group; its panel and its dashed box stay');
await page.fill('#ps-ltl-part [data-ltl-ev="when"]', 'soon');
await page.keyboard.press('Enter');
await wait(250);
ok((await item(tl.id)).plan.events[0].when === '4' &&
   await page.evaluate(() => document.querySelector('#ps-ltl-part [data-ltl-ev="when"]').value === '4'),
   'a time that is not a time is refused and the field goes back');

console.log('case 4: a mark dragged along the line keeps its panel, and When follows');
await page.selectOption('#ps-ltl-part [data-ltl-ev="row"]', '');
await wait(250);
m = await at(tl.id, 'lay-ev', 2);
const wk16 = await axisAt(tl.id, 16);
ok(await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-ltl-ev') === 'when'),
   '(the keyboard is still in the When field of the first event)');
await page.mouse.move(m.x, m.y);
await page.mouse.down();
await wait(120);
pt = await part();
ok(pt && pt.kind === 'event' && pt.idx === 2 &&
   await page.evaluate(() => document.getElementById('ps-ltl-ev-name-2').value === 'Follow-up visit'),
   'the press on another mark opens that event');
await page.mouse.move(m.x - 12, m.y, { steps: 3 });
await page.mouse.move(wk16.x, m.y, { steps: 6 });
await wait(150);
ok(await page.evaluate(() => document.querySelector('#ps-ltl-part [data-ltl-ev="when"]').value === '16'),
   'mid-drag, over week 16, the When field already reads 16, though it has the keyboard');
ok((await panel()).halo === 1, 'and the dashed box is still on it');
await page.mouse.up();
await wait(350);
ok((await item(tl.id)).plan.events[2].when === '16' && (await part()).idx === 2, 'dropped, the event happens at 16 and its panel is still open');
await page.click('#ps-lundo');
await wait(350);
ok((await item(tl.id)).plan.events[2].when === '24', 'one Undo puts it back at 24');

console.log('case 5: a click on a phase opens the phase');
let ph = await at(tl.id, 'lay-phase', 3);
await page.mouse.click(ph.x, ph.y);
await wait(450);
pt = await part();
p = await panel();
ok(pt && pt.kind === 'phase' && pt.idx === 3 && p.title === 'Phase' && p.back, 'the Follow-up block opens the fourth phase');
ok(!(await pop()), 'and no color card opened on the way (a click used to open one)');
ok(await page.evaluate(() => document.getElementById('ps-ltl-ph-name-3').value === 'Follow-up' &&
       document.querySelector('#ps-ltl-part [data-ltl-ph="from"]').value === '12' &&
       document.querySelector('#ps-ltl-part [data-ltl-ph="to"]').value === '24'),
   'it shows Follow-up, from 12 to 24');
ok(inside(await haloBox(tl.id), ph), 'the dashed box is on the block');
await page.fill('#ps-ltl-part [data-ltl-ph="to"]', '20');
await page.keyboard.press('Tab');
await wait(300);
ok((await item(tl.id)).plan.phases[3].to === 20, 'a typed end shortens it');
await page.fill('#ps-ltl-part [data-ltl-ph="to"]', '5');
await page.keyboard.press('Tab');
await wait(250);
ok((await item(tl.id)).plan.phases[3].to === 20, 'an end before the start is refused');
await page.click('#ps-ltl-part [data-ltl-ph="fillto"][data-color="#d6ecc6"]');
await wait(250);
ok((await item(tl.id)).plan.phases[3].fill === '#d6ecc6' &&
   await page.evaluate(id => document.querySelector('.ps-litem[data-item-id="' + id + '"] [data-role="lay-phase"][data-idx="3"]').getAttribute('fill') === '#d6ecc6', tl.id),
   'a fill is one click');
const docked = () => page.evaluate(() => { const d = document.querySelector('#ps-ltl-cc-dock .ps-lcp'); return !!d && d.getClientRects().length > 0; });
await page.click('#ps-ltl-cc-cur');
await wait(300);
ok(await docked() && !(await pop()), 'any other color is in the picker the chip opens under the row, in the panel (no card over the figure)');
await page.click('#ps-ltl-cc-cur');
await wait(250);
ok(!(await docked()) && (await part()).kind === 'phase', 'the chip closes it again and the phase stays open');

console.log('case 6: a click on a group name opens the group');
let g = await at(tl.id, 'lay-row-label', 'Drug');
await page.mouse.click(g.x, g.y);
await wait(300);
pt = await part();
p = await panel();
ok(pt && pt.kind === 'row' && pt.idx === 0 && p.title === 'Group' && p.controls <= 6, 'Drug opens the first group, ' + p.controls + ' controls');
ok(await page.evaluate(() => document.getElementById('ps-ltl-rw-name-0').value === 'Drug' &&
       document.querySelector('#ps-ltl-part [data-ltl-rw="up"]').disabled &&
       !document.querySelector('#ps-ltl-part [data-ltl-rw="down"]').disabled),
   'its name, Move down, and Move up greyed at the top');
await page.fill('#ps-ltl-rw-name-0', 'Treatment');
await page.keyboard.press('Enter');
await wait(300);
let it = await item(tl.id);
ok(it.plan.rows.join('|') === 'Treatment|Placebo' && it.plan.phases.some(x => x.row === 'Treatment') && !it.plan.phases.some(x => x.row === 'Drug'),
   'renamed, it takes its phases with it');
await page.focus('#ps-ltl-part [data-ltl-rw="down"]');
await page.keyboard.press('Enter');
await wait(300);
it = await item(tl.id);
pt = await part();
ok(it.plan.rows.join('|') === 'Placebo|Treatment' && pt.kind === 'row' && pt.idx === 1 &&
   await page.evaluate(() => document.getElementById('ps-ltl-rw-name-1').value === 'Treatment'),
   'Move down puts it second, and the panel is still its own');
ok(await page.evaluate(() => { const a = document.activeElement; return !!a && a.isConnected && a.getAttribute('data-ltl-rw') === 'up'; }),
   'at the bottom, the keyboard is on Move up (Move down has nothing left to do)');
await page.click('#ps-ltl-part [data-ltl-rw="remove"]');
await wait(350);
it = await item(tl.id);
ok(it.plan.rows.join('|') === 'Placebo' && !it.plan.phases.some(x => x.row === 'Treatment') && it.plan.phases.length === 4,
   'Delete group removes the row; its phase goes to the axis');
ok(!(await part()) && (await panel()).title === 'Timeline', 'and the panel is the timeline again');
await page.click('#ps-lundo');
await wait(350);
ok((await item(tl.id)).plan.rows.length === 2, 'one Undo brings the group back');

console.log('case 7: a click on the axis opens the axis');
let ax = await axisAt(tl.id, 7);
await page.mouse.click(ax.x, ax.y);
await wait(300);
pt = await part();
p = await panel();
ok(pt && pt.kind === 'axis' && p.title === 'Time axis' && p.unit && p.back && !p.ends,
   'a click on the line opens the time axis; the line settings stay folded');
ok(await page.evaluate(id => !!document.querySelector('.ps-litem[data-item-id="' + id + '"] [data-role="lay-axis-label"]'), tl.id) &&
   inside(await haloBox(tl.id), ax), 'the dashed box is round the axis');
const num = await at(tl.id, 'lay-axis-label', 0);
await page.click('#ps-ltl-back');
await wait(200);
await page.mouse.click(num.x, num.y);
await wait(300);
ok((await part()) && (await part()).kind === 'axis', 'so does a click on one of its numbers');
await page.fill('#ps-ltl-ax-end', '30');
await page.keyboard.press('Enter');
await wait(300);
ok((await item(tl.id)).plan.axis.end === 30, 'a typed end lengthens the axis');
await page.click('#ps-ltl-add-break');
await wait(300);
ok((await item(tl.id)).plan.breaks.length === 1 &&
   await page.evaluate(() => document.querySelectorAll('#ps-ltl-breaks .ps-ltl-item').length === 1),
   'Add break adds a break in time and lists it here');
await page.click('#ps-ltl-linefold > summary');
await wait(200);
ok((await panel()).ends, 'Line and ticks opens from its heading');
await page.click('[data-ltl-ends="plain"]');
await wait(250);
ok((await item(tl.id)).ends === 'plain', 'and Ends is set from there');
await page.click('#ps-lundo'); await wait(250);
await page.click('#ps-lundo'); await wait(250);
await page.click('#ps-lundo'); await wait(300);
ok((await item(tl.id)).plan.axis.end === 24 && (await item(tl.id)).plan.breaks.length === 0, 'three Undos take the three changes back');

console.log('case 8: Escape closes the part, then the selection; Delete removes the part');
await page.click('#ps-ltl-back');
await wait(250);
p = await panel();
ok(!(await part()) && p.title === 'Timeline' && p.addEvent && p.halo === 0, 'the way back shows the whole timeline, and the dashed box is gone');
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
await page.click('#ps-lundo');
await wait(350);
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

console.log('case 9: the Parts list is the keyboard\'s way in, and the way back returns to it');
await page.focus('#ps-ltl-partsfold > summary');
await page.keyboard.press('Enter');
await wait(250);
const list = await page.evaluate(() => Array.from(document.querySelectorAll('#ps-ltl-parts [data-ltl-part]')).map(b =>
    b.getAttribute('data-ltl-part') + ':' + b.querySelector('.ps-ltl-partnm').textContent));
ok(list.length === 10 && list[0] === 'axis:Time axis' && list[1] === 'event:Allocation' && list[4] === 'phase:Screening' && list[9].indexOf('row:') === 0,
   'it lists the axis, three events, four phases and two groups (' + list.length + ')');
ok(await page.evaluate(() => document.getElementById('ps-ltl-parts-count').textContent === '10'), 'and its heading says how many');
await page.keyboard.press('Tab');
await page.keyboard.press('Tab');
await page.keyboard.press('Tab');
ok(await page.evaluate(() => { const a = document.activeElement; return !!a && a.getAttribute('data-ltl-part') === 'event' && a.getAttribute('data-idx') === '1'; }),
   'Tab walks down it');
await page.keyboard.press('Enter');
await wait(300);
pt = await part();
ok(pt && pt.kind === 'event' && pt.idx === 1 &&
   await page.evaluate(() => document.activeElement && document.activeElement.id === 'ps-ltl-ev-name-1'),
   'Enter opens that event with the keyboard in its Name field');
await page.keyboard.press('Shift+Tab');
ok(await page.evaluate(() => document.activeElement && document.activeElement.id === 'ps-ltl-back'), 'the way back is the control before it');
await page.keyboard.press('Enter');
await wait(300);
ok(!(await part()) && await page.evaluate(() => { const a = document.activeElement; return !!a && a.getAttribute('data-ltl-part') === 'event' && a.getAttribute('data-idx') === '1'; }),
   'and it returns the keyboard to that event in the list');
await page.focus('#ps-ltl-add-event');
await page.keyboard.press('Enter');
await wait(350);
pt = await part();
ok((await item(tl.id)).plan.events.length === 4 && pt && pt.kind === 'event' && pt.idx === 3 &&
   await page.evaluate(() => { const a = document.activeElement; return !!a && a.id === 'ps-ltl-ev-name-3' && a.selectionStart === 0 && a.selectionEnd === a.value.length; }),
   'Add event adds one and opens it, its name selected for typing');
await page.keyboard.type('Blood draw');
await wait(250);
ok((await item(tl.id)).plan.events[3].name === 'Blood draw', 'typed straight over');
await page.click('#ps-lundo'); await wait(250);
await page.click('#ps-lundo'); await wait(350);
ok((await item(tl.id)).plan.events.length === 3 && !(await part()) && (await panel()).title === 'Timeline' && errors.length === 0,
   'Undo past the Add closes its panel and shows the timeline');
await page.focus('#ps-lviewport');
await page.keyboard.press('Enter');
await wait(250);
ok(await page.evaluate(() => document.activeElement && document.activeElement.id === 'ps-ltl-add-event'),
   'Enter on the figure lands on the first of the timeline\'s settings');

console.log('case 10: double-clicks still edit on the figure');
let lab = await at(tl.id, 'lay-ev-label', 'Assessments');
await page.mouse.dblclick(lab.x, lab.y);
await wait(400);
ok(await page.evaluate(id => { const f = document.querySelector('.ps-litem[data-item-id="' + id + '"] input.ps-ltl-edit'); return !!f && document.activeElement === f && f.value === 'Assessments'; }, tl.id),
   'a double-click on a name opens a field over it');
pt = await part();
ok(pt && pt.kind === 'event' && pt.idx === 1, 'and that event is the open part');
await page.keyboard.press(mod + '+a');
await page.keyboard.type('Visits');
await page.keyboard.press('Enter');
await wait(350);
ok((await item(tl.id)).plan.events[1].name === 'Visits' &&
   await page.evaluate(() => document.getElementById('ps-ltl-ev-name-1').value === 'Visits'),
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
ok(pt && pt.kind === 'event' && pt.idx === 3 && (await panel()).title === 'Event', 'and the new event is the open part');

console.log('case 11: the hand-built kind works the same way');
await page.evaluate(() => window.PS_SHELL.runCommand('insert-timeline'));
await wait(450);
const free = (await items()).find(i => i.kind === 'timeline' && !i.plan);
p = await panel();
ok(p.hint && p.addTick && !p.addEvent && !p.table && p.partsFold && !p.ends && p.height <= p.room,
   'its panel: the hint, Add tick and Add band, text size, color, labels, and the folds (' + p.height + ' px with the Parts list open and two layers)');
ok(await page.evaluate(() => document.querySelectorAll('#ps-ltl-ticks, #ps-ltl-bands').length === 0), 'no lists of every tick and band');
let tk = await at(free.id, 'lay-tick', 1);
await page.mouse.click(tk.x, tk.y);
await wait(300);
pt = await part();
p = await panel();
ok(pt && pt.kind === 'tick' && pt.idx === 1 && p.title === 'Tick' && p.back && p.halo === 1 &&
   await page.evaluate(() => document.getElementById('ps-ltl-tick-label-1').value === 'Step 1' &&
       document.querySelector('#ps-ltl-part [data-ltl-tick="pos"]').value === '33'),
   'a click on a tick opens that tick: Step 1, at 33 percent of the line');
await page.fill('#ps-ltl-tick-label-1', 'Surgery');
await wait(200);
await page.fill('#ps-ltl-part [data-ltl-tick="pos"]', '50');
await page.keyboard.press('Enter');
await wait(300);
it = await item(free.id);
ok(it.ticks[1].label === 'Surgery' && Math.abs(it.ticks[1].pos - 0.5) < 1e-9, 'its label and its place are typed there');
const ln = await page.evaluate(id => {
    const r = document.querySelector('.ps-litem[data-item-id="' + id + '"] .ps-ltl-line-hit').getBoundingClientRect();
    return { x: r.left + r.width * 0.2, y: r.top + r.height / 2 };
}, free.id);
await page.mouse.click(ln.x, ln.y);
await wait(300);
pt = await part();
ok(pt && pt.kind === 'line' && (await panel()).title === 'Line', 'a click on the bare line, between two ticks, opens the line');
await page.click('#ps-ltl-back');
await wait(250);
await page.click('#ps-ltl-add-band');
await wait(350);
pt = await part();
p = await panel();
ok((await item(free.id)).bands.length === 1 && pt && pt.kind === 'band' && pt.idx === 0 && p.title === 'Phase band',
   'Add band adds one and opens it');
await page.selectOption('#ps-ltl-part [data-ltl-band="b"]', '3');
await wait(250);
await page.fill('#ps-ltl-part [data-ltl-band="label"]', 'Dosing');
await wait(250);
it = await item(free.id);
ok(it.bands[0].a === 0 && it.bands[0].b === 3 && it.bands[0].label === 'Dosing', 'its ticks and its label are set there');
await page.click('#ps-ltl-back');
await wait(250);
let bd = await at(free.id, 'lay-band', 0, 0.3);
await page.mouse.click(bd.x, bd.y);
await wait(400);
pt = await part();
ok(pt && pt.kind === 'band' && !(await pop()), 'a click on the band opens the band, with no color card');
await page.click('#ps-ltl-part [data-ltl-band="fillto"][data-color="#e9f4df"]');
await wait(250);
ok((await item(free.id)).bands[0].fill === '#e9f4df', 'and its fill is one click');
// (the band now covers the line from end to end, so the list is the way to it)
await page.evaluate(id => window.PS_SHELL.selectTimelinePart(id, 'line', -1), free.id);
await wait(250);
pt = await part();
p = await panel();
ok(pt && pt.kind === 'line' && p.title === 'Line' && p.ends && p.back, 'the line opens Ends, Line, Ticks and Length, laid out in the open');
await page.click('[data-ltl-ends="arrow"]');
await wait(250);
await page.fill('#ps-ltl-tickl-num', '20');
await page.dispatchEvent('#ps-ltl-tickl-num', 'change');
await wait(250);
it = await item(free.id);
ok(it.ends === 'arrow' && it.tickLen === 20, 'and they change the line');
await page.focus('#ps-lviewport');
await page.keyboard.press('Escape');
await wait(250);
await page.evaluate(id => window.PS_SHELL.selectTimelinePart(id, 'tick', 0), free.id);
await wait(250);
await page.click('#ps-ltl-part [data-ltl-tick="remove"]');
await wait(350);
it = await item(free.id);
ok(it.ticks.length === 3 && it.bands.length === 0 && !(await part()), 'Delete tick removes the tick and the band that touched it');
await page.click('#ps-lundo');
await wait(350);

console.log('case 12: the dashed box stays on the page; a mixed selection shows the shared look');
m = await at(tl.id, 'lay-ev', 0);
await page.mouse.click(m.x, m.y);
await wait(300);
ok((await panel()).halo === 1, 'an event is open and marked');
const svg = (await page.evaluate(() => window.PS_SHELL.exportSource('white'))).svg;
ok(svg.indexOf('lay-part-halo') === -1 && svg.indexOf('stroke-dasharray') === -1 && svg.indexOf('ps-ltl-part-halo') === -1,
   'the exported file carries no dashed box');
await page.evaluate(ids => window.PS_SHELL.selectLayoutItems(ids), [tl.id, free.id]);
await wait(300);
p = await panel();
ok(!(await part()) && p.halo === 0 && p.size && !p.hint && !p.addEvent && !p.addTick && !p.partsFold && p.posX && !p.page,
   'two timelines selected: text size, color and their position; no part, no Add buttons');
ok(await page.evaluate(() => document.getElementById('ps-ltl-title').textContent === 'Timeline (2 items)'), 'the section says Timeline (2 items)');
await page.evaluate(id => window.PS_SHELL.selectLayoutItems([id]), tl.id);
await wait(250);
ok(!(await part()) && (await panel()).title === 'Timeline', 'back on one timeline, no part is left open from before');
const text = await page.evaluate(() => window.PS_SHELL.projectText());
ok(text.indexOf('lay-part-halo') === -1 && text.indexOf('"part"') === -1, 'and a saved project holds nothing about which part was open');

ok(errors.length === 0, 'no page errors' + (errors.length ? ' (' + errors[0] + ')' : ''));
await browser.close();
if (failures) { console.log(failures + ' failure(s)'); process.exit(1); }
console.log('layout-timeline-parts-check: PASS');
