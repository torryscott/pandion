// Journal checks, a legend from the figure, re-lettering and find and
// replace in Layouts (Oct 2026, from the Illustrations app): the checks in
// the export dialog with their Show buttons, a legend inserted from the
// arrow styles and shared fills in one group, panel letters re-lettered in
// reading order in the first label's style, and find and replace across
// box text, arrow labels and timeline labels, one undo step.
//
// Control: point PS_PAGE at a tree without the feature and case 1 fails at
// the missing checks block (#ps-export-checks-field).
import { createRequire } from 'node:module';
import path from 'node:path';

function loadPlaywright() {
    for (const base of [process.cwd(), new URL('.', import.meta.url).pathname,
                        '/private/tmp', '/tmp']) {
        try { return createRequire(path.join(base, 'x.js'))('playwright'); }
        catch { /* try the next shared dependency location */ }
    }
    console.error('playwright not found');
    process.exit(2);
}
function ok(cond, msg) {
    if (!cond) throw new Error(msg);
    console.log('  ok  ' + msg);
}
const { chromium } = loadPlaywright();
const pageUrl = 'file://' + (process.env.PS_PAGE
    ? path.resolve(process.env.PS_PAGE)
    : path.resolve(new URL('.', import.meta.url).pathname, '..', 'index.html'));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
await page.goto(pageUrl);
await page.waitForTimeout(700);
if (await page.locator('#ps-welcome').isVisible()) {
    await page.click('#ps-welcome-sample');
    await page.waitForTimeout(1500);
}
const items = () => page.evaluate(() => window.PS_SHELL.chart().items);
const sel = () => page.evaluate(() => window.PS_SHELL.laySelectedIds());
const png = await page.evaluate(() => {
    const cv = document.createElement('canvas'); cv.width = 200; cv.height = 150;
    cv.getContext('2d').fillRect(0, 0, 200, 150);
    return cv.toDataURL('image/png');
});
await page.evaluate(async (src) => {
    const s = ms => new Promise(r => setTimeout(r, ms));
    window.PS_SHELL.addLayout(); await s(800);
    window.PS_SHELL.setWorkspace('layout'); await s(500);
    const c = window.PS_SHELL.chart();
    c.items.push({ id: 'tiny', kind: 'text', text: 'n = 12', x: 60, y: 60, fontSize: 6 });
    c.items.push({ id: 'soft', kind: 'image', src, natW: 200, natH: 150, x: 300, y: 60, w: 400, h: 300 });
    c.items.push({ id: 'edge', kind: 'box', text: 'Over the edge', x: 980, y: 400, w: 150, h: 44, fill: '#ffffff', border: 'thin', corner: 4 });
    c.items.push({ id: 'ghost', kind: 'chart', chartId: 'no-such-chart', x: 60, y: 400, w: 240, h: 160 });
    c.items.push({ id: 'hid', kind: 'box', text: 'Hidden', x: 60, y: 600, w: 150, h: 44, fill: '#ffffff', border: 'thin', corner: 4, hidden: true });
    window.PS_SHELL.selectLayoutItems([]);
}, png);
await page.waitForTimeout(300);

console.log('case 1: the export dialog runs the checks and Show selects the finding');
await page.evaluate(() => window.PS_SHELL.runCommand('export'));
await page.waitForTimeout(400);
let checks = await page.evaluate(() => {
    const f = document.getElementById('ps-export-checks-field');
    if (!f) return null;
    return { shown: f.style.display, head: document.getElementById('ps-export-checks-head').textContent,
             rows: Array.from(document.querySelectorAll('#ps-export-checks .ps-export-check-row'))
                .map(r => ({ warn: r.classList.contains('ps-export-check-warn'), text: r.querySelector('span').textContent,
                             show: !!r.querySelector('button') })) };
});
ok(checks && checks.shown === '', 'the exporter shows the checks block on a layout (none = control red)');
ok(checks.head === 'Checks: 4 things to look at', 'the head counts four warnings (' + checks.head + ')');
const texts = checks.rows.map(r => r.text);
ok(checks.rows.filter(r => r.warn).length === 4 && /Type smaller than 6 pt on 1 item \(smallest 6 px\)/.test(texts[0]) &&
   /An image prints below 300 dpi at this size \(lowest 48 dpi\)/.test(texts[1]) &&
   /1 item runs past the page edge/.test(texts[2]) && /1 chart panel has no chart to show/.test(texts[3]),
   'small type, a soft image, an item past the edge and an empty panel are each named (' + texts.join(' | ') + ')');
ok(!checks.rows[4].warn && /1 hidden item is left out of the export/.test(texts[4]) && !checks.rows[4].show,
   'the hidden item is an information row with no Show button');
await page.click('#ps-export-checks .ps-export-check-row:nth-child(2) button');
await page.waitForTimeout(350);
ok(await page.evaluate(() => document.getElementById('ps-exporter').style.display) === 'none' &&
   (await sel()).join() === 'soft', 'Show closes the dialog and selects the soft image');
await page.evaluate(() => {
    const c = window.PS_SHELL.chart();
    c.items = [];
    window.PS_SHELL.selectLayoutItems([]);
});
await page.waitForTimeout(200);
await page.evaluate(() => window.PS_SHELL.runCommand('export'));
await page.waitForTimeout(300);
checks = await page.evaluate(() => ({ head: document.getElementById('ps-export-checks-head').textContent,
    first: document.querySelector('#ps-export-checks .ps-export-check-row span').textContent }));
ok(checks.head === 'Checks: nothing to fix' && checks.first === 'The layout is empty.', 'an empty layout reads as nothing to fix');
await page.keyboard.press('Escape');
await page.waitForTimeout(200);

console.log('case 2: a legend from the arrow styles and the shared fills, one group');
await page.evaluate(() => {
    const c = window.PS_SHELL.chart();
    const box = (id, text, x, y, fill) => ({ id, kind: 'box', text, x, y, w: 120, h: 44, fill, border: 'thin', corner: 4 });
    c.items.push(box('b1', 'Kinase A', 60, 60, '#eef4fc'));
    c.items.push(box('b2', 'Kinase B', 260, 60, '#eef4fc'));
    c.items.push(box('b3', 'Inhibitor', 60, 200, '#fdf0f0'));
    c.items.push(box('b4', '', 260, 200, '#e9f4df'));
    c.items.push({ id: 'a1', kind: 'arrow', from: { id: 'b1' }, to: { id: 'b2' }, route: 'straight', heads: 'end', width: 1.5, color: '#22364d', x: 0, y: 0 });
    c.items.push({ id: 'a2', kind: 'arrow', from: { id: 'b3' }, to: { id: 'b2' }, route: 'straight', heads: 'inhibit', width: 1.5, color: '#902634', dashed: true, x: 0, y: 0 });
    c.items.push({ id: 'a3', kind: 'arrow', from: { id: 'b1' }, to: { id: 'b4' }, route: 'straight', heads: 'end', width: 1.5, color: '#22364d', x: 0, y: 0 });
    window.PS_SHELL.selectLayoutItems([]);
});
await page.waitForTimeout(250);
const before = (await items()).length;
await page.evaluate(() => window.PS_SHELL.runCommand('insert-legend'));
await page.waitForTimeout(400);
let its = await items();
const added = its.slice(before);
const labels = added.filter(i => i.kind === 'text').map(i => i.text);
ok(added.length === 8 && labels.length === 4, 'the legend adds four rows: a sample and a label each (' + added.length + ' items)');
ok(labels[0] === 'Activates' && labels[1] === 'Inhibits, indirectly' && labels[2] === 'Kinase A, Kinase B' && labels[3] === 'Inhibitor',
   'the labels name the two arrow styles and the two shared fills (' + labels.join(' | ') + ')');
const samples = added.filter(i => i.kind !== 'text');
ok(samples[0].kind === 'arrow' && samples[0].heads === 'end' && !samples[0].from && samples[1].heads === 'inhibit' && samples[1].dashed === true &&
   samples[2].kind === 'box' && samples[2].fill === '#eef4fc' && samples[3].fill === '#fdf0f0',
   'the samples carry the styles they stand for');
ok(added.every(i => i.group && i.group === added[0].group) && (await sel()).length === 8,
   'the legend is one group, selected');
await page.evaluate(() => window.PS_SHELL.runCommand('insert-legend'));
await page.waitForTimeout(300);
ok((await items()).length === before + 16, 'a second legend is another group (the first legend\'s own rows count as styles in use)');

console.log('case 3: re-lettering follows reading order and the first label\'s style');
await page.evaluate(() => {
    const c = window.PS_SHELL.chart();
    c.items = [];
    c.items.push({ id: 'l1', kind: 'text', text: '(c)', x: 60, y: 50, fontSize: 20, bold: true });
    c.items.push({ id: 'l2', kind: 'text', text: '(a)', x: 400, y: 56, fontSize: 20, bold: true });
    c.items.push({ id: 'l3', kind: 'text', text: '(b)', x: 60, y: 320, fontSize: 20, bold: true });
    c.items.push({ id: 'l4', kind: 'text', text: 'Not a letter', x: 60, y: 500, fontSize: 14, bold: true });
    window.PS_SHELL.selectLayoutItems([]);
});
await page.waitForTimeout(200);
await page.evaluate(() => window.PS_SHELL.runCommand('layout-reletter'));
await page.waitForTimeout(300);
its = await items();
const byId = id => its.find(i => i.id === id).text;
ok(byId('l1') === '(a)' && byId('l2') === '(b)' && byId('l3') === '(c)' && byId('l4') === 'Not a letter',
   'top row left to right then the next row, lowercase in parentheses like the first (' +
   ['l1', 'l2', 'l3'].map(byId).join(' ') + ')');
await page.click('#ps-lundo');
await page.waitForTimeout(300);
its = await items();
ok(byId('l1') === '(c)' && byId('l2') === '(a)', 'Undo restores the old letters in one step');

console.log('case 4: find and replace across boxes, arrows and timelines');
await page.evaluate(() => {
    const c = window.PS_SHELL.chart();
    c.items = [];
    c.items.push({ id: 'b1', kind: 'box', text: 'Rat cortex', x: 60, y: 60, w: 150, h: 44, fill: '#ffffff', border: 'thin', corner: 4 });
    c.items.push({ id: 'b2', kind: 'box', text: 'Rat hippocampus', x: 300, y: 60, w: 150, h: 44, fill: '#ffffff', border: 'thin', corner: 4 });
    c.items.push({ id: 'a1', kind: 'arrow', from: { id: 'b1' }, to: { id: 'b2' }, route: 'straight', heads: 'end', width: 1.5, color: '#22364d', label: 'rat to rat', x: 0, y: 0 });
    c.items.push({ id: 'tl', kind: 'timeline', x: 60, y: 300, w: 400, h: 84, ticks: [{ pos: 0, label: 'Rat arrives' }, { pos: 1, label: 'Day 10', sub: 'strategy' }], bands: [{ from: 0.2, to: 0.6, label: 'Rat training', fill: '#e8f0fb' }] });
    window.PS_SHELL.selectLayoutItems([]);
});
await page.waitForTimeout(200);
await page.evaluate(() => window.PS_SHELL.runCommand('layout-replace'));
await page.waitForTimeout(300);
ok(await page.evaluate(() => document.getElementById('ps-lreplace-dialog').style.display === 'flex' &&
   document.activeElement && document.activeElement.id === 'ps-lreplace-find'),
   'the dialog opens with focus in Find');
await page.fill('#ps-lreplace-find', 'rat');
await page.waitForTimeout(150);
let count = await page.evaluate(() => document.getElementById('ps-lreplace-count').textContent);
ok(count === '7 matches in 4 items', 'a case-blind search counts every field, strategy included (' + count + ')');
await page.check('#ps-lreplace-words');
await page.waitForTimeout(150);
count = await page.evaluate(() => document.getElementById('ps-lreplace-count').textContent);
ok(count === '6 matches in 4 items', 'Whole words drops the one inside strategy (' + count + ')');
await page.check('#ps-lreplace-case');
await page.waitForTimeout(150);
count = await page.evaluate(() => document.getElementById('ps-lreplace-count').textContent);
ok(count === '2 matches in 1 item', 'Match case keeps the lowercase arrow label only, two hits in one item (' + count + ')');
await page.uncheck('#ps-lreplace-case');
await page.fill('#ps-lreplace-with', 'Mouse');
await page.click('#ps-lreplace-all');
await page.waitForTimeout(400);
its = await items();
const tl = its.find(i => i.id === 'tl');
ok(its.find(i => i.id === 'b1').text === 'Mouse cortex' && its.find(i => i.id === 'a1').label === 'Mouse to Mouse' &&
   tl.ticks[0].label === 'Mouse arrives' && tl.ticks[1].sub === 'strategy' && tl.bands[0].label === 'Mouse training',
   'Replace all rewrites boxes, the arrow label, the tick and the band, and leaves strategy alone');
ok(await page.evaluate(() => document.getElementById('ps-lreplace-count').textContent) === 'No matches on this layout.',
   'the count line reads zero afterward');
await page.keyboard.press('Escape');
await page.waitForTimeout(200);
ok(await page.evaluate(() => document.getElementById('ps-lreplace-dialog').style.display) === 'none', 'Escape closes the dialog');
await page.click('#ps-lundo');
await page.waitForTimeout(300);
its = await items();
ok(its.find(i => i.id === 'b1').text === 'Rat cortex' && its.find(i => i.id === 'tl').bands[0].label === 'Rat training',
   'Undo restores every field in one step');

ok(errors.length === 0, 'no page errors (' + errors.join(' | ') + ')');
await browser.close();
console.log('layout-finish-check: PASS');
