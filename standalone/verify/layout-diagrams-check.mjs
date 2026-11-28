// Diagram wizards and the arrow extensions they need (Oct 2026): the parts
// of the Pandion Illustrations app worth keeping, ported into Layouts as
// ordinary boxes, arrows, text and timelines.
//
// Cases: (1) an arrow can carry an inhibit bar, a dashed line, a label and
// a pinned side, on the page, in the file and in the rail, and two ends
// pinned to the same side run around the outside; (2) several arrows into
// one side of a box spread along it; (3) the Add part menu offers the
// wizards and the dialog is a named modal listing six of them; (4) PRISMA
// from counts: the derived counts, one grouped insertion, one undo step;
// (5) a diagram from text: layered boxes, a labelled arrow, a red inhibit
// arrow and a loop around the outside; (6) the timeline from a preset, its
// ticks, bands and events, raised labels where they would collide, and
// thinned day labels on a crowded axis; (7) the .pand round trip and the
// PDF export carry the new arrow fields.
// CONTROL: on a tree before this work the Add part menu has no wizard
// entries (case 3 fails) and an arrow's bar, dash and label never draw
// (case 1 fails).
//
// Usage: node standalone/verify/layout-diagrams-check.mjs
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
const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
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
const items = () => page.evaluate(() => window.PS_SHELL.chart().items);
const kinds = list => list.reduce((m, i) => (m[i.kind] = (m[i.kind] || 0) + 1, m), {});
const wait = ms => page.waitForTimeout(ms);

console.log('case 1: an arrow carries an inhibit bar, a dashed line, a label and pinned sides');
await page.evaluate(() => {
    const c = window.PS_SHELL.chart();
    c.items.push(
        { id: 'i1', kind: 'box', text: 'Source', fontSize: 12, x: 100, y: 120, w: 150, h: 44, fill: '#ffffff', border: 'thin', corner: 4 },
        { id: 'i2', kind: 'box', text: 'Target', fontSize: 12, x: 420, y: 120, w: 150, h: 44, fill: '#ffffff', border: 'thin', corner: 4 },
        { id: 'i3', kind: 'arrow', from: { id: 'i1' }, to: { id: 'i2' }, route: 'straight', heads: 'inhibit',
          dashed: true, label: 'DA', width: 1.5, color: '#902634', x: 0, y: 0, ax: 0, ay: 0, bx: 0, by: 0 },
        { id: 'i4', kind: 'arrow', from: { id: 'i2', side: 'r' }, to: { id: 'i1', side: 'r' }, route: 'elbow', heads: 'end',
          width: 1.5, color: '#22364d', x: 0, y: 0, ax: 0, ay: 0, bx: 0, by: 0 });
    window.PS_SHELL.selectLayoutItems(['i3']);
});
await wait(300);
let svg = (await page.evaluate(() => window.PS_SHELL.exportSource('white'))).svg;
const dashed = /<path[^>]*stroke-dasharray="6 4\.5"/.test(svg);
const bars = (svg.match(/<line[^>]*stroke-linecap="butt"/g) || []).length;
ok(dashed && bars === 1 && svg.indexOf('>DA<') !== -1 && (svg.match(/<polygon/g) || []).length === 1,
   'the file draws the dashed line, one inhibit bar, the label and the other arrow\'s head');
const loop = await page.evaluate(() => {
    const c = window.PS_SHELL.chart();
    const a = c.items.find(i => i.id === 'i4');
    const node = document.querySelector('.ps-litem[data-item-id="i4"] svg path:not(.ps-larrow-hit):not(.ps-larrow-halo)');
    const d = node ? node.getAttribute('d') : '';
    const xs = (d.match(/[ML]([-\d.]+) /g) || []).map(s => parseFloat(s.slice(1)));
    return { points: xs.length, maxX: Math.max(...xs) + a.x, from: a.from.side, to: a.to.side };
});
ok(loop.points === 4 && loop.from === 'r' && loop.to === 'r' && loop.maxX > 420 + 150 + 20,
   'two ends pinned to the right run out past the right edge and back: four points, outside (' +
   JSON.stringify(loop) + ')');
const rail = await page.evaluate(() => ({
    inhibit: document.querySelector('[data-larrow-heads="inhibit"]').getAttribute('aria-pressed'),
    dashed: document.querySelector('[data-larrow-dash="dashed"]').getAttribute('aria-pressed'),
    label: document.getElementById('ps-larrow-label').value,
    fromSideEnabled: !document.getElementById('ps-larrow-fromside').disabled,
    fromSide: document.getElementById('ps-larrow-fromside').value,
    // the accessible list names every item (the parts probe's idiom)
    name: Array.from(document.querySelectorAll('#ps-layout-options [role="option"]'))
        .map(o => o.getAttribute('aria-label') || '').find(l => /^Arrow/.test(l) && /DA/.test(l)) || ''
}));
ok(rail.inhibit === 'true' && rail.dashed === 'true' && rail.label === 'DA' && rail.fromSideEnabled && rail.fromSide === '',
   'the rail shows Inhibit, Dashed, the label and an enabled side select reading auto');
ok(/labeled "DA"/.test(rail.name || ''), 'the arrow\'s accessible name carries the label (' + rail.name + ')');
const depthBefore = await page.evaluate(() => window.PS_SHELL.layoutHistoryDepth());
await page.selectOption('#ps-larrow-fromside', 't');
await wait(250);
const pinned = await page.evaluate(() => window.PS_SHELL.chart().items.find(i => i.id === 'i3').from.side);
await page.click('#ps-lundo');
await wait(250);
const unpinned = await page.evaluate(() => window.PS_SHELL.chart().items.find(i => i.id === 'i3').from.side);
ok(pinned === 't' && unpinned === undefined &&
   (await page.evaluate(() => window.PS_SHELL.layoutHistoryDepth())) >= depthBefore,
   'pinning a side from the rail is one undo step');
await page.fill('#ps-larrow-label', 'dopamine');
await page.dispatchEvent('#ps-larrow-label', 'change');
await wait(250);
ok((await page.evaluate(() => window.PS_SHELL.chart().items.find(i => i.id === 'i3').label)) === 'dopamine',
   'typing in the Label box writes the arrow\'s label');

console.log('case 2: several arrows into one side of a box spread along it');
await page.evaluate(() => {
    const c = window.PS_SHELL.chart();
    for (let k = 0; k < 3; k++)
        c.items.push({ id: 'i' + (10 + k), kind: 'box', text: 'In ' + k, fontSize: 12, x: 100, y: 300 + k * 70, w: 120, h: 40,
                       fill: '#ffffff', border: 'thin', corner: 4 });
    c.items.push({ id: 'i20', kind: 'box', text: 'Hub', fontSize: 12, x: 500, y: 360, w: 150, h: 60, fill: '#ffffff', border: 'thin', corner: 4 });
    for (let k = 0; k < 3; k++)
        c.items.push({ id: 'i' + (30 + k), kind: 'arrow', from: { id: 'i' + (10 + k) }, to: { id: 'i20' }, route: 'straight', heads: 'end',
                       width: 1.5, color: '#22364d', x: 0, y: 0, ax: 0, ay: 0, bx: 0, by: 0 });
    window.PS_SHELL.selectLayoutItems([]);
});
await wait(300);
const ends = await page.evaluate(() => window.PS_SHELL.chart().items
    .filter(i => i.kind === 'arrow' && i.to && i.to.id === 'i20').map(i => Math.round(i.y + i.by)));
ok(ends.length === 3 && new Set(ends).size === 3 && ends[0] < ends[1] && ends[1] < ends[2],
   'three arrows into the hub arrive at three different heights, in the order of their sources (' + ends.join(', ') + ')');

console.log('case 3: the Add part menu offers the wizards; the dialog is a named modal');
await page.click('#ps-laddpart');
await wait(200);
const menu = await page.evaluate(() => Array.from(document.querySelectorAll('#ps-contextmenu button[data-context-action]'))
    .map(b => b.getAttribute('data-context-action')));
// Shape joined the menu with the shapes slice, Pen and Pencil with the
// drawing slice (their own probes pin them).
ok(menu.join(',') === 'part-box,part-arrow,part-shape,part-pen,part-pencil,part-timeline,part-wizards,part-diagram,part-templates',
   'Box, Arrow, Shape, Pen, Pencil, Timeline, Diagram wizards, Diagram from text, Templates (' + menu.join(',') + ')');
await page.click('#ps-contextmenu button[data-context-action="part-wizards"]');
await wait(400);
const dlg = await page.evaluate(() => {
    const d = document.getElementById('ps-wizard-dialog');
    return { open: getComputedStyle(d).display, role: d.getAttribute('role'), modal: d.getAttribute('aria-modal'),
             named: !!document.getElementById(d.getAttribute('aria-labelledby')),
             options: Array.from(d.querySelectorAll('[data-wizard]')).map(b => b.getAttribute('data-wizard')),
             selected: (d.querySelector('[data-wizard][aria-selected="true"]') || {}).getAttribute('data-wizard'),
             preview: !!d.querySelector('#ps-wizard-preview svg'),
             focusInside: d.contains(document.activeElement) };
});
ok(dlg.open === 'flex' && dlg.role === 'dialog' && dlg.modal === 'true' && dlg.named,
   'the dialog opens as a named modal');
ok(dlg.options.join(',') === 'timeline,prisma,consort,pathway,diagram,abstract' && dlg.selected === 'timeline' && dlg.preview,
   'six wizards in order, the timeline picked first, with a live preview');
ok(dlg.focusInside, 'focus moves into the dialog');
await page.keyboard.press('Escape');
await wait(300);
ok((await page.evaluate(() => getComputedStyle(document.getElementById('ps-wizard-dialog')).display)) === 'none',
   'Escape closes it');

console.log('case 4: PRISMA from counts, inserted as one group, one undo step');
await page.evaluate(() => window.PS_SHELL.runCommand('insert-wizard'));
await wait(300);
await page.click('#ps-wizard-dialog [data-wizard="prisma"]');
await wait(300);
const dbInput = page.locator('#ps-wizard-form input[aria-label="Records from databases"]');
await dbInput.fill('2000');
await wait(400);
const prismaPreview = await page.evaluate(() => Array.from(document.querySelectorAll('#ps-wizard-preview svg text')).map(t => t.textContent).join(' | '));
ok(prismaPreview.indexOf('Databases (n = 2000)') !== -1 && prismaPreview.indexOf('(n = 1760)') !== -1,
   'the preview shows the typed count and the derived records screened (2000 + 86 - 312 - 14 = 1760)');
const countBefore = (await items()).length;
const depthPrisma = await page.evaluate(() => window.PS_SHELL.layoutHistoryDepth());
await page.click('#ps-wizard-add');
await wait(600);
let list = await items();
const added = list.slice(countBefore);
const groupIds = new Set(added.map(i => i.group));
ok(added.length === 21 && kinds(added).box === 13 && kinds(added).arrow === 8 && groupIds.size === 1 && [...groupIds][0],
   'twenty-one items land: thirteen boxes and eight arrows in one group');
ok((await page.evaluate(() => window.PS_SHELL.layoutSelection().length)) === 21 &&
   (await page.evaluate(() => window.PS_SHELL.layoutHistoryDepth())) === depthPrisma + 1,
   'they are selected and the insertion is one history step');
ok(added.filter(i => i.kind === 'arrow').every(a => a.from && a.to && added.some(b => b.id === a.from.id) && added.some(b => b.id === a.to.id)),
   'every arrow is attached to boxes from the same insertion');
await page.click('#ps-lundo');
await wait(300);
ok((await items()).length === countBefore, 'one undo takes the whole diagram back');
await page.click('#ps-lredo');
await wait(300);
ok((await items()).length === countBefore + 21, 'redo brings it back');

console.log('case 5: a diagram from text');
await page.evaluate(() => window.PS_SHELL.runCommand('insert-diagram'));
await wait(300);
ok((await page.evaluate(() => document.querySelector('#ps-wizard-dialog [data-wizard][aria-selected="true"]').getAttribute('data-wizard'))) === 'diagram',
   'Diagram from text opens on its own wizard');
await page.fill('#ps-wizard-form textarea', 'A -> B: go\nB -| C\nC -> A\nB -- D');
await wait(400);
const diag = await page.evaluate(() => {
    const svg = document.querySelector('#ps-wizard-preview svg');
    return { rects: svg.querySelectorAll('rect').length, texts: Array.from(svg.querySelectorAll('text')).map(t => t.textContent),
             bars: svg.querySelectorAll('line[stroke-linecap="butt"]').length,
             red: Array.from(svg.querySelectorAll('path')).filter(p => p.getAttribute('stroke') === '#902634').length };
});
ok(diag.rects === 4 && diag.texts.indexOf('go') !== -1 && diag.bars === 1 && diag.red === 1,
   'four boxes, the label, one red inhibit bar (' + JSON.stringify(diag) + ')');
const before5 = (await items()).length;
await page.click('#ps-wizard-add');
await wait(600);
list = await items();
const made5 = list.slice(before5);
const byText = t => made5.find(i => i.kind === 'box' && i.text === t);
const loopArrow = made5.find(i => i.kind === 'arrow' && i.from && i.to && i.from.id === byText('C').id && i.to.id === byText('A').id);
ok(made5.length === 8 && byText('A') && byText('B') && byText('C') && byText('D') && byText('A').y < byText('B').y && byText('B').y < byText('C').y,
   'the boxes land in layers, A above B above C');
ok(loopArrow && loopArrow.from.side && loopArrow.from.side === loopArrow.to.side && loopArrow.route === 'elbow',
   'the arrow that closes the loop has both ends pinned to one side');
const plain = made5.find(i => i.kind === 'arrow' && i.to && i.to.id === byText('D').id);
ok(plain && plain.heads === 'none', 'A -- D is a plain line without a head');

console.log('case 6: the timeline from a preset, labels that fit');
await page.evaluate(() => window.PS_SHELL.runCommand('insert-wizard'));
await wait(300);
await page.selectOption('#ps-wizard-form select', 'clinical');
await wait(500);
const clin = await page.evaluate(() => ({
    start: document.querySelector('#ps-wizard-form input[aria-label="Start"]').value,
    texts: Array.from(document.querySelectorAll('#ps-wizard-preview svg text')).map(t => t.textContent)
}));
ok(clin.start === '-2' && clin.texts.indexOf('Week -2') !== -1 && clin.texts.indexOf('Screening') !== -1 && clin.texts.indexOf('Randomization') !== -1,
   'the clinical preset fills the form and the preview (start -2, Week -2, Screening, Randomization)');
const before6 = (await items()).length;
await page.click('#ps-wizard-add');
await wait(600);
list = await items();
const tl = list.slice(before6).find(i => i.kind === 'timeline');
ok(tl && tl.plan && tl.plan.events.length === 3 && tl.plan.phases.length === 4 && tl.plan.rows.length === 2 &&
   tl.ends === 'arrow' && (!tl.ticks || !tl.ticks.length) &&
   tl.plan.events.some(e => e.name === 'Randomization' && e.when === '0') &&
   tl.plan.phases.some(p => p.name === 'Follow-up' && p.from === 12 && p.to === 24),
   'the inserted timeline keeps its table: three events, four phases, two groups, an arrowed end');
await page.evaluate(() => window.PS_SHELL.runCommand('insert-wizard'));
await wait(300);
await page.selectOption('#ps-wizard-form select', 'blank');
await wait(300);
await page.fill('#ps-wizard-form input[aria-label="End"]', '30');
await page.fill('#ps-wizard-form input[aria-label="Ticks every"]', '5');
await page.fill('#ps-wizard-form textarea[aria-label^="Events"]', 'Alpha test | 1\nBeta test | 2\nGamma test | 3');
await wait(500);
const crowd = await page.evaluate(() => {
    const svg = document.querySelector('#ps-wizard-preview svg');
    const labels = Array.from(svg.querySelectorAll('text')).filter(t => /test$/.test(t.textContent)).map(t => parseFloat(t.getAttribute('y')));
    return { ys: labels, stems: svg.querySelectorAll('line[stroke-opacity]').length };
});
ok(crowd.ys.length === 3 && new Set(crowd.ys).size === 3 && crowd.stems === 2,
   'three labels one day apart take three rows, two of them on stems (y ' + crowd.ys.join(', ') + ')');
await page.fill('#ps-wizard-form input[aria-label="End"]', '60');
await page.fill('#ps-wizard-form input[aria-label="Ticks every"]', '1');
await page.fill('#ps-wizard-form textarea[aria-label^="Events"]', '');
await wait(500);
const dense = await page.evaluate(() => {
    const t = Array.from(document.querySelectorAll('#ps-wizard-preview svg text')).map(x => x.textContent);
    return { days: t.filter(s => /^Day \d+$|^\d+$/.test(s)).length, first: t[0] };
});
ok(dense.days > 5 && dense.days < 61 && dense.first === 'Day 0',
   'sixty-one ticks print only the day labels that fit, the unit on the first (' + dense.days + ' labels)');
await page.click('#ps-wizard-cancel');
await wait(200);

console.log('case 7: the .pand round trip and the PDF export carry the new arrow fields');
const text = await page.evaluate(() => window.PS_SHELL.projectText());
await page.evaluate(t => window.PS_SHELL.openProjectText(t), text);
await wait(800);
const back = await page.evaluate(() => {
    const lay = window.PS_SHELL.charts().filter(c => c.type === 'layout');
    const p = lay[lay.length - 1];
    const a = p.items.find(i => i.id === 'i3'), l = p.items.find(i => i.id === 'i4');
    return { label: a && a.label, dashed: a && a.dashed, heads: a && a.heads, side: l && l.from.side, timelines: p.items.filter(i => i.kind === 'timeline').length };
});
ok(back.label === 'dopamine' && back.dashed === true && back.heads === 'inhibit' && back.side === 'r' && back.timelines >= 1,
   'label, dash, inhibit head, pinned side and the timeline come back from the file');
const pdfBytes = await page.evaluate(async () => {
    const b = await window.PS_SHELL.exportBlob('pdf', 300, 'white');
    return b ? (b.size || b.byteLength || 0) : 0;
});
ok(pdfBytes > 4000, 'the PDF export of the figure succeeds (' + pdfBytes + ' bytes)');

ok(errors.length === 0, 'no page errors' + (errors.length ? ' (' + errors[0] + ')' : ''));
await browser.close();
if (failures) { console.log(failures + ' failure(s)'); process.exit(1); }
console.log('layout-diagrams-check: PASS');
