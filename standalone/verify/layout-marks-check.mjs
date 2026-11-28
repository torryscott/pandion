// Marks and symbols in layout text (Oct 2026, from the Illustrations app):
// **bold**, *italic*, ^sup and _sub in text items, boxes and arrow labels
// on the canvas and in the export, run-aware wrapping, backslash names
// becoming symbols on commit, the Symbols row, plain names for the arrow
// lists and the accessible labels, and the untouched plain-text path.
//
// Control: point PS_PAGE at a tree without the feature and case 1 fails at
// the missing Symbols row (#ps-ltx-symbols).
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
await page.evaluate(async () => {
    const s = ms => new Promise(r => setTimeout(r, ms));
    window.PS_SHELL.addLayout(); await s(800);
    window.PS_SHELL.setWorkspace('layout'); await s(500);
    const c = window.PS_SHELL.chart();
    c.items.push({ id: 't1', kind: 'text', text: 'Start', x: 60, y: 60, fontSize: 14 });
    window.PS_SHELL.selectLayoutItems(['t1']);
});
await page.waitForTimeout(300);
const items = () => page.evaluate(() => window.PS_SHELL.chart().items);
const itemNode = id => '.ps-litem[data-item-id="' + id + '"]';
const exportSvg = async () => (await page.evaluate(() => window.PS_SHELL.exportSource('white'))).svg;
const tspans = (svg, needle) => {
    const m = svg.match(new RegExp('<text[^>]*>(?:(?!</text>).)*' + needle + '(?:(?!</text>).)*</text>', 's'));
    if (!m) return null;
    return Array.from(m[0].matchAll(/<tspan([^>]*)>([^<]*)<\/tspan>/g)).map(x => ({ attrs: x[1], text: x[2] }));
};

console.log('case 1: the editor turns names into symbols and the canvas draws the marks');
ok(await page.locator('#ps-ltx-symbols button').count() >= 40,
   'the Text rail carries the Symbols row (none = control red)');
await page.dblclick(itemNode('t1') + ' .ps-ltext');
await page.waitForTimeout(200);
await page.keyboard.press(process.platform === 'darwin' ? 'Meta+a' : 'Control+a');
await page.keyboard.type('IL-1\\beta **bold** and *it* x^2 H_{2}O');
await page.evaluate(() => document.querySelector('textarea.ps-ltext-edit').blur());
await page.waitForTimeout(300);
let its = await items();
ok(its[0].text === 'IL-1β **bold** and *it* x^2 H_{2}O', 'the stored text has the beta and keeps the marks (' + its[0].text + ')');
let dom = await page.evaluate(sel => {
    const n = document.querySelector(sel + ' .ps-ltext');
    const one = tag => Array.from(n.querySelectorAll(tag)).map(e => e.textContent);
    return { b: one('b'), i: one('i'), sup: one('sup'), sub: one('sub'), text: n.textContent };
}, itemNode('t1'));
ok(dom.b.join() === 'bold' && dom.i.join() === 'it' && dom.sup.join() === '2' && dom.sub.join() === '2' &&
   dom.text === 'IL-1β bold and it x2 H2O',
   'the canvas draws b, i, sup and sub around the runs and no marker characters');

console.log('case 2: the export writes the runs as tspans with the raised and lowered offsets');
let svg = await exportSvg();
let runs = tspans(svg, 'bold');
ok(runs && runs.length === 9, 'the text is nine runs (' + (runs && runs.length) + ')');
ok(/x="64"/.test(runs[0].attrs) && !/dy/.test(runs[0].attrs) && runs[0].text === 'IL-1β ',
   'the first run carries x and no shift');
ok(/font-weight="700"/.test(runs[1].attrs) && runs[1].text === 'bold' && !/x=/.test(runs[1].attrs),
   'the bold run flows on with font-weight 700');
ok(/font-style="italic"/.test(runs[3].attrs) && runs[3].text === 'it', 'the italic run carries font-style');
ok(/dy="-5.04"/.test(runs[5].attrs) && /font-size="9.8"/.test(runs[5].attrs) && runs[5].text === '2',
   'the superscript rises 0.36 of the size at 70% size');
ok(/dy="5.04"/.test(runs[6].attrs) && !/font-size/.test(runs[6].attrs) && runs[6].text === ' H',
   'the next run drops back to the baseline');
ok(/dy="2.52"/.test(runs[7].attrs) && /font-size="9.8"/.test(runs[7].attrs) && runs[7].text === '2',
   'the subscript drops 0.18 of the size at 70% size');
ok(/dy="-2.52"/.test(runs[8].attrs) && !/font-size/.test(runs[8].attrs) && runs[8].text === 'O',
   'the run after it rises back to the baseline');

console.log('case 3: a bold phrase that wraps stays bold on both lines; plain text keeps the old path');
await page.evaluate(() => {
    const c = window.PS_SHELL.chart();
    const p = window.PS_SHELL.chart().page || null;
    c.items.push({ id: 't2', kind: 'text', text: '**a long bold phrase that has to wrap across more than one line here**',
                   x: 860, y: 200, fontSize: 14 });
    c.items.push({ id: 't3', kind: 'text', text: 'Plain words\nSecond line', x: 60, y: 300, fontSize: 14 });
    window.PS_SHELL.selectLayoutItems(['t2']);
});
await page.waitForTimeout(300);
svg = await exportSvg();
runs = tspans(svg, 'phrase');
ok(runs && runs.length >= 2 && runs.every(r => /font-weight="700"/.test(r.attrs) && /x="864"/.test(r.attrs)) &&
   /dy="17.5"/.test(runs[1].attrs),
   'the phrase wraps into ' + (runs && runs.length) + ' bold lines, each starting at x with the line step');
runs = tspans(svg, 'Plain words');
ok(runs && runs.length === 2 && !/font-weight|font-style|font-size/.test(runs[0].attrs + runs[1].attrs) &&
   /dy="1.25em"/.test(runs[1].attrs), 'plain text still exports one tspan per line with the em line step');
const plainDom = await page.evaluate(sel => document.querySelector(sel + ' .ps-ltext').innerHTML, itemNode('t3'));
ok(plainDom === 'Plain words\nSecond line', 'the plain canvas node is untouched text');

console.log('case 4: a box and an arrow label take marks; names and labels read the plain words');
await page.evaluate(() => {
    const c = window.PS_SHELL.chart();
    c.items.push({ id: 'b1', kind: 'box', shape: 'ellipse', text: 'E = mc^2', x: 60, y: 420, w: 150, h: 80, fill: '#ffffff', border: 'thin', corner: 4 });
    c.items.push({ id: 'b2', kind: 'box', text: 'Kinase **A**', x: 300, y: 420, w: 150, h: 44, fill: '#ffffff', border: 'thin', corner: 4 });
    c.items.push({ id: 'a1', kind: 'arrow', from: { id: 'b2' }, to: { id: 'b1' }, route: 'straight', heads: 'end', width: 1.5, color: '#22364d', x: 0, y: 0 });
    window.PS_SHELL.selectLayoutItems(['a1']);
});
await page.waitForTimeout(300);
ok(await page.evaluate(sel => document.querySelector(sel + ' .ps-lbox sup').textContent, itemNode('b1')) === '2',
   'the box draws its superscript on the canvas');
svg = await exportSvg();
runs = tspans(svg, 'mc');
// A box's text is 13 px, so its raised run climbs 0.36 x 13.
ok(runs && runs.length === 2 && /dy="-4.68"/.test(runs[1].attrs) && /font-size="9.1"/.test(runs[1].attrs),
   'the box exports its raised run at the box\'s own size');
await page.fill('#ps-larrow-label', '\\to **on**');
await page.dispatchEvent('#ps-larrow-label', 'change');
await page.waitForTimeout(300);
its = await items();
ok(its.find(i => i.id === 'a1').label === '→ **on**', 'the label input turns the name into the arrow on commit');
const labelDom = await page.evaluate(sel => {
    const t = document.querySelector(sel + ' svg text');
    return t ? t.innerHTML : null;
}, itemNode('a1'));
ok(/<tspan[^>]*>→ <\/tspan><tspan[^>]*font-weight="700"[^>]*>on<\/tspan>/.test(labelDom),
   'the arrow label draws its bold run on the canvas (' + labelDom + ')');
const fromOpts = await page.evaluate(() => Array.from(document.querySelectorAll('#ps-larrow-from option')).map(o => o.textContent));
ok(fromOpts.indexOf('Kinase A') !== -1, 'the From list names the box by its plain words (' + fromOpts.join(' | ') + ')');
const aria = await page.evaluate(() => Array.from(document.querySelectorAll('#ps-layout-options [role="option"]'))
    .map(o => o.getAttribute('aria-label')).find(l => /Kinase/.test(l)));
ok(/"Kinase A"/.test(aria), 'the accessible name reads the plain words (' + aria + ')');

console.log('case 5: the Symbols row inserts at the editor caret, or onto the selected text');
await page.evaluate(() => window.PS_SHELL.selectLayoutItems(['t3']));
await page.waitForTimeout(200);
await page.dblclick(itemNode('t3') + ' .ps-ltext');
await page.waitForTimeout(200);
await page.keyboard.press('End');
await page.click('#ps-ltx-symbols button[data-symbol="alpha"]');
await page.waitForTimeout(150);
const taValue = await page.evaluate(() => {
    const ta = document.querySelector('textarea.ps-ltext-edit');
    return ta ? { v: ta.value, focused: document.activeElement === ta } : null;
});
ok(taValue && /α$/.test(taValue.v) && taValue.focused, 'the alpha lands at the caret and the editor keeps focus');
await page.evaluate(() => document.querySelector('textarea.ps-ltext-edit').blur());
await page.waitForTimeout(300);
ok(/α$/.test((await items()).find(i => i.id === 't3').text), 'the commit keeps it');
await page.evaluate(() => window.PS_SHELL.selectLayoutItems(['t1']));
await page.waitForTimeout(200);
await page.click('#ps-ltx-symbols button[data-symbol="micro"]');
await page.waitForTimeout(300);
ok(/µ$/.test((await items()).find(i => i.id === 't1').text), 'with no editor open the symbol is appended to the selected text');
await page.click('#ps-lundo');
await page.waitForTimeout(300);
ok(!/µ$/.test((await items()).find(i => i.id === 't1').text), 'Undo removes it');

console.log('case 6: the PDF carries the marks (pypdf reads the words back)');
const pdfBytes = await page.evaluate(async () => {
    const blob = await window.PS_SHELL.exportBlob('pdf', 300, 'white');
    return Array.from(new Uint8Array(await blob.arrayBuffer()));
});
const py = process.env.PS_PYTHON || '';
if (py) {
    const fs = await import('node:fs');
    const os = await import('node:os');
    const tmp = path.join(os.tmpdir(), 'layout-marks-' + process.pid + '.pdf');
    fs.writeFileSync(tmp, Buffer.from(pdfBytes));
    const { execFileSync } = await import('node:child_process');
    const out = execFileSync(py, ['-c',
        'import sys;from pypdf import PdfReader;r=PdfReader(sys.argv[1]);print("".join(p.extract_text() for p in r.pages))', tmp],
        { encoding: 'utf8' });
    fs.unlinkSync(tmp);
    ok(/IL-1\s?β\s?bold/.test(out) && /mc\s?2/.test(out), 'the PDF text reads the beta, the bold run and the raised 2');
} else console.log('  note PS_PYTHON not set: the PDF read-back is skipped here (pdf-symbols-check covers the font route)');

ok(errors.length === 0, 'no page errors (' + errors.join(' | ') + ')');
await browser.close();
console.log('layout-marks-check: PASS');
