// Timelines that keep their table (Nov 2026). The wizard's timeline carries a
// plan (axis, events with their times, phases with a start and an end, breaks
// in time, groups) and draws from it, so:
//   (1) the item holds the plan and no hand-placed ticks; phases are blocks
//       above the axis, the axis numbers come from the axis itself;
//   (2) a phase keeps a decimal end (the Fear conditioning preset used to
//       draw one of its four phases, and that one short);
//   (3) a mark dragged along the line changes the event's time, and the
//       number under the tick it lands on is that time; one undo step;
//   (4) the axis end typed in the rail moves every mark and keeps every time;
//   (5) an event that happens more than once gets a bracket, an event may
//       carry a mark and a color;
//   (6) a phase name that does not fit its block is drawn above it;
//   (7) names are edited on the figure (double-click), in both kinds of
//       timeline, and a hand-built tick takes a typed position;
//   (8) a double-click on the line adds an event at that time;
//   (9) a break in time takes a short gap and drops the numbers inside it;
//   (10) groups get a row each, above the axis;
//   (11) Edit as a table reopens the form on the timeline's own table and
//        updates it in place, one undo step;
//   (12) the file, the PDF and a saved project carry the same drawing.
// CONTROL: on the tree before this work case 1 fails (the wizard made ticks
// at positions and no plan) and so does case 2 (three phases missing).
//
// Usage: node standalone/verify/layout-timeline-plan-check.mjs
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
const page = await browser.newPage({ viewport: { width: 1500, height: 1000 } });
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
// The timeline's panel is the charts' panel (Nov 2026): tabs, a row of
// buttons, and the one strip of the button that is pressed. This opens a
// tab and a button the way a person does, by clicking them.
async function gp(tab, chip) {
    if (tab) {
        const t = page.locator('#ps-ltl-part [data-gp-tab="' + tab + '"]');
        if (await t.count() && await t.getAttribute('aria-selected') !== 'true') await t.click();
    }
    if (chip) {
        const c = page.locator('#ps-ltl-part [data-gp-chip="' + chip + '"]');
        if (await c.getAttribute('aria-pressed') !== 'true') await c.click();
    }
    await page.waitForTimeout(80);
}
const items = () => page.evaluate(() => window.PS_SHELL.chart().items);
const timelines = async () => (await items()).filter(i => i.kind === 'timeline');
const node = id => '.ps-litem[data-item-id="' + id + '"]';
// The drawing of one timeline as the page shows it.
const drawn = id => page.evaluate(id => {
    const el = document.querySelector('.ps-litem[data-item-id="' + id + '"]');
    const q = sel => Array.from(el.querySelectorAll(sel));
    const box = n => { const r = n.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; };
    return {
        h: el.offsetHeight, z: el.getBoundingClientRect().width / el.offsetWidth,
        phases: q('[data-role="lay-phase"]').map(n => Object.assign(box(n), { idx: Number(n.getAttribute('data-idx')), fill: n.getAttribute('fill') })),
        phaseNames: q('[data-role="lay-phase-name"]').map(n => Object.assign(box(n), { s: n.textContent, idx: Number(n.getAttribute('data-idx')) })),
        phaseLabels: q('[data-role="lay-phase-label"]').map(n => Object.assign(box(n), { s: n.textContent, idx: Number(n.getAttribute('data-idx')) })),
        evLabels: q('[data-role="lay-ev-label"]').map(n => Object.assign(box(n), { s: n.textContent, idx: Number(n.getAttribute('data-idx')) })),
        marks: q('[data-role="lay-ev"]').map(n => Object.assign(box(n), { idx: Number(n.getAttribute('data-idx')), occ: Number(n.getAttribute('data-occ')) })),
        brackets: q('[data-role="lay-ev-bracket"]').length,
        axis: q('[data-role="lay-axis-label"]').map(n => Object.assign(box(n), { s: n.textContent })),
        axisTicks: q('[data-role="lay-axis-tick"]').map(n => box(n).cx),
        breaks: q('[data-role="lay-break"]').length,
        rows: q('[data-role="lay-row-label"]').map(n => Object.assign(box(n), { s: n.textContent })),
        circles: q('circle').length,
        polys: q('polygon').map(n => n.getAttribute('fill')),
        legacyTicks: q('[data-role="lay-tick"]').length
    };
}, id);
async function addFromWizard(preset, fill) {
    await page.evaluate(() => window.PS_SHELL.runCommand('insert-wizard'));
    await wait(300);
    if (preset) { await page.selectOption('#ps-wizard-form select', preset); await wait(400); }
    if (fill) await fill();
    await wait(400);
    const before = (await items()).map(i => i.id);
    await page.click('#ps-wizard-add');
    await wait(600);
    return (await items()).find(i => before.indexOf(i.id) === -1 && i.kind === 'timeline');
}
const mod = process.platform === 'darwin' ? 'Meta' : 'Control';

console.log('case 1: the wizard makes a timeline that keeps its table');
let tl = await addFromWizard('pharmacology');
ok(tl && tl.plan && tl.plan.events.length === 4 && tl.plan.phases.length === 4 &&
   (!tl.ticks || tl.ticks.length === 0) && tl.plan.axis.start === 0 && tl.plan.axis.end === 22 &&
   tl.plan.events[0].when === '5-18' && tl.plan.events[0].marker === 'arrow',
   'one item with a plan: four events with their times, four phases, an axis 0 to 22, no hand-placed ticks');
let d = await drawn(tl.id);
ok(d.phases.length === 4 && d.legacyTicks === 0 && d.axis.length === 12 &&
   d.axis[0].s === 'Day 0' && d.axis[11].s === 'Day 22',
   'four phase blocks and twelve day numbers, Day 0 to Day 22 (' + d.axis.map(a => a.s).join(' ') + ')');
ok(d.phases.every(p => d.axis.every(a => p.y + p.h <= a.y + 1)),
   'every phase block sits above the day numbers, a row of its own');
ok(Math.abs(d.h - tl.h) < 1 && tl.h > 84, 'the item is as tall as its drawing (' + tl.h + ' px)');

console.log('case 2: a phase keeps a decimal end (the Fear conditioning preset)');
const fear = await addFromWizard('fear');
d = await drawn(fear.id);
const fp = fear.plan.phases;
ok(fp.length === 4 && fp[0].from === 0.6 && fp[0].to === 1.4 && fp[2].from === 2.6 && fp[2].to === 5.4,
   'four phases, Conditioning 0.6 to 1.4, Extinction 2.6 to 5.4');
const byIdx = i => d.phases.find(p => p.idx === i);
ok(d.phases.length === 4 && Math.abs(byIdx(2).w / byIdx(0).w - 3.5) < 0.12 &&
   Math.abs(byIdx(3).w / byIdx(0).w - 1) < 0.08,
   'all four draw, Extinction three and a half times as wide as Conditioning, Recall as wide (' +
   d.phases.map(p => Math.round(p.w)).join(', ') + ' px)');
ok(d.axis.map(a => a.s).join('|') === 'Day 1|Day 2|Day 3|Day 4|Day 5|Day 6',
   'the axis reads Day 1 to Day 6');

console.log('case 3: a mark dragged along the line changes the time; the numbers stay true');
await page.evaluate(id => window.PS_SHELL.selectLayoutItems([id]), tl.id);
await wait(250);
d = await drawn(tl.id);
const openField = d.marks.find(m => m.idx === 1);
const day16 = d.axis.find(a => a.s === 'Day 16');
await page.mouse.move(openField.cx, openField.cy);
await page.mouse.down();
await page.mouse.move(openField.cx - 10, openField.cy, { steps: 3 });
await page.mouse.move(day16.cx, openField.cy, { steps: 6 });
await page.mouse.up();
await wait(400);
tl = (await timelines()).find(t => t.id === tl.id);
d = await drawn(tl.id);
ok(tl.plan.events[1].when === '16', 'Open field dropped over Day 16 now happens at 16 (' + tl.plan.events[1].when + ')');
ok(Math.abs(d.marks.find(m => m.idx === 1).cx - d.axis.find(a => a.s === 'Day 16').cx) < 1.5,
   'its mark stands on the tick numbered Day 16');
await gp('mark', 'when');
ok(await page.evaluate(() => { const p = window.PS_SHELL.timelinePart(); return !!p && p.kind === 'event' && p.idx === 1 &&
       document.getElementById('ps-ltl-title').textContent === 'Event - Open field' &&
       document.querySelector('#ps-ltl-part [data-ltl-ev="when"]').value === '16'; }),
   'the panel shows that event, and its When says 16');
await page.click('#ps-lundo');
await wait(350);
tl = (await timelines()).find(t => t.id === tl.id);
ok(tl.plan.events[1].when === '19', 'one Undo puts it back at 19');

console.log('case 4: the axis end typed in the rail keeps every time');
await page.evaluate(id => window.PS_SHELL.selectLayoutItems([id]), tl.id);
await wait(250);
const x19 = (await drawn(tl.id)).marks.find(m => m.idx === 1).cx;
// The axis has a panel of its own (a click on the line, or the Parts list).
await page.evaluate(id => window.PS_SHELL.selectTimelinePart(id, 'axis', -1), tl.id);
await wait(200);
await gp('axis', 'range');
await page.fill('#ps-ltl-ax-end', '28');
await page.keyboard.press('Enter');
await wait(400);
tl = (await timelines()).find(t => t.id === tl.id);
d = await drawn(tl.id);
ok(tl.plan.axis.end === 28 && tl.plan.events[1].when === '19' && d.axis[d.axis.length - 1].s === 'Day 28',
   'the axis runs to Day 28 and Open field still happens at 19');
ok(d.marks.find(m => m.idx === 1).cx < x19 - 20 &&
   Math.abs(d.marks.find(m => m.idx === 1).cx - (d.axis.find(a => a.s === 'Day 18').cx + d.axis.find(a => a.s === 'Day 20').cx) / 2) < 1.5,
   'its mark moved left, to halfway between Day 18 and Day 20');
await page.fill('#ps-ltl-ax-end', '-5');
await page.keyboard.press('Enter');
await wait(300);
tl = (await timelines()).find(t => t.id === tl.id);
ok(tl.plan.axis.end === 28 && await page.evaluate(() => document.getElementById('ps-ltl-ax-end').value === '28'),
   'an end before the start is refused and the field goes back to 28');

d = await drawn(tl.id);
const testing = d.phases.find(p => p.idx === 3), day26 = d.axis.find(a => a.s === 'Day 26');
await page.mouse.move(testing.x + testing.w - 1, testing.cy);
await page.mouse.down();
await page.mouse.move(testing.x + testing.w + 8, testing.cy, { steps: 3 });
await page.mouse.move(day26.cx, testing.cy, { steps: 6 });
await page.mouse.up();
await wait(400);
tl = (await timelines()).find(t => t.id === tl.id);
d = await drawn(tl.id);
ok(tl.plan.phases[3].to === 26 && tl.plan.phases[3].from === 19 &&
   Math.abs(d.phases.find(p => p.idx === 3).x + d.phases.find(p => p.idx === 3).w - d.axis.find(a => a.s === 'Day 26').cx) < 1.5,
   'the end of Testing dragged to Day 26 ends the phase at 26, and the block ends on that tick');
ok(await page.evaluate(() => { const p = window.PS_SHELL.timelinePart(); return !!p && p.kind === 'phase' && p.idx === 3; }),
   'and the phase whose end was dragged is the part open in the rail');
await gp('phase', 'when');
await page.fill('#ps-ltl-part input[data-ltl-ph="to"]', '22');
await page.keyboard.press('Shift+Tab');
await wait(350);
tl = (await timelines()).find(t => t.id === tl.id);
ok(tl.plan.phases[3].to === 22, 'and typed back to 22 in the panel, under When');
ok(await page.evaluate(() => { const a = document.activeElement; const w = a && a.closest && a.closest('#ps-ltl-part .ps-ltl-partbox');
       return !!w && a.isConnected && w.getAttribute('data-idx') === '3' && a.getAttribute('data-ltl-ph') === 'from'; }),
   'Shift+Tab out of the field lands on the field before it, of the same phase (the fields were not rebuilt under it)');

console.log('case 5: repeated events get a bracket; marks and colors');
d = await drawn(tl.id);
ok(d.brackets === 1 && d.marks.filter(m => m.idx === 0 && m.occ >= 0).length === 14,
   'Daily injections (5-18): one bracket over fourteen marks');
const inj = d.evLabels.find(l => l.s === 'Daily injections'), injMarks = d.marks.filter(m => m.idx === 0 && m.occ >= 0);
ok(inj && Math.abs(inj.cx - (injMarks[0].cx + injMarks[13].cx) / 2) < 2,
   'its name is centred on the bracket');
await page.evaluate(id => window.PS_SHELL.selectTimelinePart(id, 'event', 1), tl.id);
await wait(200);
await gp('mark', 'shape');
await page.focus('#ps-ltl-part [data-ltl-ev="marker"][data-v="dot"]');
await page.keyboard.press('Enter');
await wait(350);
ok(await page.evaluate(() => { const a = document.activeElement; const w = a && a.closest && a.closest('#ps-ltl-part .ps-ltl-partbox');
       return !!w && a.isConnected && w.getAttribute('data-idx') === '1' && a.getAttribute('data-ltl-ev') === 'marker' &&
              a.getAttribute('data-v') === 'dot' && a.getAttribute('aria-pressed') === 'true'; }),
   'the mark buttons keep the keyboard after a choice');
tl = (await timelines()).find(t => t.id === tl.id);
d = await drawn(tl.id);
ok(tl.plan.events[1].marker === 'dot' && d.circles === 1, 'Shape turns Open field into a dot');
ok(d.polys.filter(f => f === '#22364d').length >= 15,
   'the injections are arrows and Tissue a triangle, in the timeline\'s ink');

console.log('case 6: a phase name that does not fit its block is drawn above it');
await page.evaluate(id => {
    const it = window.PS_SHELL.chart().items.find(i => i.id === id);
    it.w = 320; window.PS_SHELL.selectLayoutItems([id]);
}, tl.id);
await wait(350);
d = await drawn(tl.id);
ok(d.phaseLabels.length >= 1 && d.phaseNames.length + d.phaseLabels.length === 4,
   'at 320 px ' + d.phaseLabels.length + ' of the four names moved above their blocks (' + d.phaseLabels.map(l => l.s).join(', ') + ')');
ok(d.phaseNames.every(nm => { const b = d.phases.find(p => p.idx === nm.idx); return nm.x >= b.x - 0.5 && nm.x + nm.w <= b.x + b.w + 0.5; }),
   'every name still inside a block fits inside it');
ok(d.phaseLabels.every(l => d.phases.every(p => l.y + l.h <= p.y + 1)),
   'the moved names stand clear above the blocks');
await page.evaluate(id => { window.PS_SHELL.chart().items.find(i => i.id === id).w = 700; window.PS_SHELL.selectLayoutItems([id]); }, tl.id);
await wait(300);

console.log('case 7: names are edited on the figure');
d = await drawn(tl.id);
const tissue = d.evLabels.find(l => l.s === 'Tissue');
await page.mouse.dblclick(tissue.cx, tissue.cy);
await wait(350);
ok(await page.evaluate(id => { const f = document.querySelector('.ps-litem[data-item-id="' + id + '"] input.ps-ltl-edit'); return !!f && document.activeElement === f && f.value === 'Tissue'; }, tl.id),
   'a double-click on Tissue opens a field over it, holding the name');
await page.keyboard.press(mod + '+a');
await page.keyboard.type('Perfusion');
await page.keyboard.press('Enter');
await wait(350);
tl = (await timelines()).find(t => t.id === tl.id);
ok(tl.plan.events[3].name === 'Perfusion' && !(await page.$(node(tl.id) + ' input.ps-ltl-edit')),
   'Enter keeps the new name and closes the field');
d = await drawn(tl.id);
const habit = d.phases.find(p => p.idx === 0);
await page.mouse.dblclick(habit.cx, habit.cy);
await wait(350);
await page.keyboard.press(mod + '+a');
await page.keyboard.type('Handling');
await page.keyboard.press('Escape');
await wait(300);
tl = (await timelines()).find(t => t.id === tl.id);
ok(tl.plan.phases[0].name === 'Habituation', 'Escape leaves a phase name as it was');
await page.mouse.dblclick(habit.cx, habit.cy);
await wait(350);
await page.keyboard.press(mod + '+a');
await page.keyboard.type('Handling');
await page.mouse.click(habit.cx, habit.cy + 220);
await wait(450);
tl = (await timelines()).find(t => t.id === tl.id);
ok(tl.plan.phases[0].name === 'Handling', 'a press elsewhere keeps it');
ok(await page.evaluate(() => { const p = document.getElementById('ps-lcolorpop'); return !p || p.style.display === 'none'; }),
   'and the double-clicks opened no color card on the way');
d = await drawn(tl.id);
const drugBlock = d.phases.find(p => p.idx === 2);
await page.mouse.click(drugBlock.cx, drugBlock.cy);
await wait(500);
ok(await page.evaluate(() => { const p = document.getElementById('ps-lcolorpop'), part = window.PS_SHELL.timelinePart();
       return (!p || p.style.display === 'none') && !!part && part.kind === 'phase' && part.idx === 2 &&
              document.getElementById('ps-ltl-title').textContent === 'Phase - Drug treatment' &&
              window.PS_SHELL.timelinePanel().tab === 'phase'; }),
   'a single click on a phase opens that phase in the panel, on its Phase tab (it used to open a color card)');
await gp('phase', 'fill');
ok(await page.evaluate(() => { const p = document.getElementById('ps-lcolorpop'), d = document.querySelector('#ps-ltl-cc-dock .ps-lcp');
       return (!p || p.style.display === 'none') && !!d && d.getClientRects().length > 0; }),
   'its color picker stands in the panel, under the Fill strip, with no card and no further click');
// the hand-built kind
await page.evaluate(() => window.PS_SHELL.runCommand('insert-timeline'));
await wait(400);
let free = (await timelines()).find(t => !t.plan);
let step1 = await page.evaluate(id => {
    const n = Array.from(document.querySelectorAll('.ps-litem[data-item-id="' + id + '"] [data-role="lay-tick-label"]')).find(t => t.textContent === 'Step 1');
    const r = n.getBoundingClientRect(); return { cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
}, free.id);
await page.mouse.dblclick(step1.cx, step1.cy);
await wait(350);
await page.keyboard.press(mod + '+a');
await page.keyboard.type('Surgery');
await page.keyboard.press('Enter');
await wait(350);
free = (await timelines()).find(t => t.id === free.id);
ok(free.ticks[1].label === 'Surgery', 'a hand-built tick label is edited the same way');
await gp('tick', 'place');
await page.fill('#ps-ltl-part input[data-ltl-tick="pos"]', '50');
await page.keyboard.press('Enter');
await wait(350);
free = (await timelines()).find(t => t.id === free.id);
ok(Math.abs(free.ticks[1].pos - 0.5) < 1e-9, 'and its place is typed as a percent of the line (50)');
ok((await drawn(free.id)).legacyTicks === 4 && !free.plan, 'the hand-built timeline still draws its own way');

console.log('case 8: a double-click on the line adds an event at that time');
await page.evaluate(id => window.PS_SHELL.selectLayoutItems([id]), tl.id);
await wait(250);
d = await drawn(tl.id);
const day24 = d.axis.find(a => a.s === 'Day 24'), tickY = await page.evaluate(id => {
    const strips = Array.from(document.querySelectorAll('.ps-litem[data-item-id="' + id + '"] [data-role="lay-axis"]'));
    const r = strips.find(n => !(n.getAttribute('data-row') || '')).getBoundingClientRect();
    return r.top + r.height / 2;
}, tl.id);
await page.mouse.dblclick(day24.cx, tickY);
await wait(400);
await page.keyboard.type('Weigh');
await page.keyboard.press('Enter');
await wait(350);
tl = (await timelines()).find(t => t.id === tl.id);
ok(tl.plan.events.length === 5 && tl.plan.events[4].when === '24' && tl.plan.events[4].name === 'Weigh',
   'a fifth event at 24, named in the field that opened on it');

console.log('case 9: a break in time');
const rec = await addFromWizard('recovery');
d = await drawn(rec.id);
ok(rec.plan.breaks.length === 1 && d.breaks === 1, 'the preset carries one break, drawn once on the axis');
const nums = d.axis.map(a => Number(a.s.replace('Day ', ''))).filter(n => isFinite(n));
ok(nums.length >= 2 && nums.every(n => n <= 4 || n >= 27),
   'no day number between 4 and 27 (' + d.axis.map(a => a.s).join(' ') + ')');
const sorted = d.axisTicks.slice().sort((a, b) => a - b);
const steps = sorted.slice(1).map((x, i) => x - sorted[i]);
const usual = steps.slice().sort((a, b) => a - b)[Math.floor(steps.length / 2)];
ok(steps.filter(s => Math.abs(s / d.z - 18) < 1.5).length === 1 && usual / d.z > 40,
   'the gap is 18 px where an ordinary day is ' + Math.round(usual / d.z) + ' px');

console.log('case 10: groups get a row each');
const clin = await addFromWizard('clinical');
d = await drawn(clin.id);
ok(clin.plan.rows.join('|') === 'Drug|Placebo' && d.rows.map(r => r.s).join('|') === 'Drug|Placebo',
   'two groups, their names drawn at the left');
const phaseOf = name => d.phases.find(p => p.idx === clin.plan.phases.findIndex(x => x.name === name));
ok(phaseOf('Active drug').y < phaseOf('Placebo').y && phaseOf('Placebo').y < phaseOf('Screening').y,
   'Drug above Placebo above the axis phases');
ok(Math.abs(phaseOf('Active drug').x - phaseOf('Placebo').x) < 0.5 && Math.abs(phaseOf('Active drug').w - phaseOf('Placebo').w) < 0.5,
   'the two arms span the same weeks');
ok(d.rows[0].x + d.rows[0].w <= phaseOf('Screening').x + 0.5, 'the names sit left of the axis');
await page.evaluate(id => window.PS_SHELL.selectLayoutItems([id]), clin.id);
await wait(250);
await gp('parts');
ok(await page.evaluate(() => document.querySelectorAll('#ps-ltl-parts [data-ltl-part="row"]').length === 2 &&
       document.querySelectorAll('#ps-ltl-parts [data-ltl-part="phase"]').length === 4),
   'the Parts tab of the panel names the two groups and the four phases');
await page.evaluate(id => window.PS_SHELL.selectTimelinePart(id, 'phase', 0), clin.id);
await wait(200);
await gp('phase', 'group');
ok(await page.evaluate(() => Array.from(document.querySelectorAll('#ps-ltl-part select[data-ltl-ph="row"] option')).map(o => o.textContent).join('|') === 'On the axis|Drug|Placebo'),
   'and a phase\'s panel offers them under Group, a button it has only where the timeline has groups');

console.log('case 11: Edit as a table reopens the form and updates in place');
await page.evaluate(id => window.PS_SHELL.selectLayoutItems([id]), tl.id);
await wait(250);
const place = (({ x, y, w }) => ({ x, y, w }))(tl);
await gp('timeline', 'table');
await page.click('#ps-ltl-edit-table');
await wait(400);
const dlg = await page.evaluate(() => ({
    title: document.getElementById('ps-wizard-title').textContent,
    add: document.getElementById('ps-wizard-add').textContent,
    list: getComputedStyle(document.getElementById('ps-wizard-list')).display,
    preset: !!document.querySelector('#ps-wizard-form select'),
    events: document.querySelector('#ps-wizard-form textarea[aria-label^="Events"]').value,
    end: document.querySelector('#ps-wizard-form input[aria-label="End"]').value,
    preview: !!document.querySelector('#ps-wizard-preview svg text')
}));
ok(dlg.title === 'Edit timeline' && dlg.add === 'Update timeline' && dlg.list === 'none' && !dlg.preset && dlg.preview,
   'the dialog says Edit timeline, offers Update, and shows no list of wizards and no preset');
ok(dlg.end === '28' && dlg.events.split('\n').length === 5 && dlg.events.indexOf('Daily injections | 5-18 | arrow') === 0 &&
   dlg.events.indexOf('Open field | 19 | dot') !== -1 && dlg.events.indexOf('Perfusion | 22 | triangle') !== -1,
   'the form holds the timeline\'s own table, marks included');
await page.fill('#ps-wizard-form textarea[aria-label^="Events"]', dlg.events + '\nRecovery check | 26 | diamond red');
await wait(400);
await page.click('#ps-wizard-add');
await wait(500);
const after = (await timelines()).find(t => t.id === tl.id);
ok(after && after.plan.events.length === 6 && after.plan.events[5].marker === 'diamond' && after.plan.events[5].color === '#902634' &&
   after.x === place.x && after.y === place.y && after.w === place.w,
   'the same item, in the same place, now has a sixth event with a red diamond');
ok(await page.evaluate(() => document.getElementById('ps-wizard-title').textContent === 'Diagram wizards' &&
       !document.getElementById('ps-wizard-dialog').classList.contains('ps-wizard-editing')),
   'the dialog is the wizard list again for the next time');
await page.click('#ps-lundo');
await wait(350);
ok((await timelines()).find(t => t.id === tl.id).plan.events.length === 5, 'one Undo takes the table edit back');
await page.click('#ps-lredo');
await wait(350);

console.log('case 12: the file, the PDF and a saved project carry the drawing');
tl = (await timelines()).find(t => t.id === tl.id);
d = await drawn(tl.id);
const svg = (await page.evaluate(() => window.PS_SHELL.exportSource('white'))).svg;
const has = s => svg.indexOf('>' + s + '<') !== -1;
ok(has('Perfusion') && has('Daily injections') && has('Handling') && has('Day 28') && has('Drug') && has('Placebo') && has('Surgery'),
   'the exported SVG carries the names of all the timelines on the page');
ok(svg.indexOf('data-role') === -1 && svg.indexOf('fill="transparent"') === -1,
   'and none of the page\'s hit areas or roles');
await page.evaluate(() => window.PS_SHELL.runCommand('layout-replace'));
await wait(300);
await page.fill('#ps-lreplace-find', 'Placebo');
await page.fill('#ps-lreplace-with', 'Vehicle');
await wait(200);
await page.click('#ps-lreplace-all');
await wait(350);
await page.keyboard.press('Escape');
await wait(200);
const renamed = (await timelines()).find(t => t.plan && t.plan.rows && t.plan.rows.length === 2);
ok(renamed.plan.rows.join('|') === 'Drug|Vehicle' && renamed.plan.phases.some(p => p.name === 'Vehicle' && p.row === 'Vehicle') &&
   !renamed.plan.phases.some(p => p.row === 'Placebo'),
   'Find and replace renames a group and takes its phases with it (Placebo to Vehicle)');
const pdfBytes = await page.evaluate(async () => {
    const b = await window.PS_SHELL.exportBlob('pdf', 300, 'white');
    return b ? (b.size || b.byteLength || 0) : 0;
});
ok(pdfBytes > 4000, 'the PDF export succeeds (' + pdfBytes + ' bytes)');
const text = await page.evaluate(() => window.PS_SHELL.projectText());
await page.evaluate(t => window.PS_SHELL.openProjectText(t), text);
await wait(900);
const back = await page.evaluate(() => {
    const lay = window.PS_SHELL.charts().filter(c => c.type === 'layout');
    const tls = lay[lay.length - 1].items.filter(i => i.kind === 'timeline');
    return { planned: tls.filter(t => t.plan).length, free: tls.filter(t => !t.plan).length,
             six: tls.some(t => t.plan && t.plan.events.length === 6 && t.plan.axis.end === 28) };
});
ok(back.planned === 4 && back.free === 1 && back.six,
   'a saved project brings back four planned timelines and the hand-built one, tables intact');

ok(errors.length === 0, 'no page errors' + (errors.length ? ' (' + errors[0] + ')' : ''));
await browser.close();
if (failures) { console.log(failures + ' failure(s)'); process.exit(1); }
console.log('layout-timeline-plan-check: PASS');
