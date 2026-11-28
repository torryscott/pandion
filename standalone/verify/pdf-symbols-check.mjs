// Greek letters and symbols in PDF (Oct 2026, from Pandion Illustrations).
// The PDF's standard fonts encode only WinAnsi, so a Greek letter, an
// arrow or a superscript garbled its text and the spacing of its line.
// Every text node is now split where its font must change: Greek, arrows
// and math in the standard Symbol font, marks in ZapfDingbats, Unicode
// super- and subscripts as small raised or lowered runs, a few written
// out, the rest "?".
//
// Cases: (1) a layout with a text item and a box full of such characters
// exports a PDF whose fonts include Symbol and ZapfDingbats and whose text,
// read back independently by pypdf, carries the Greek, the arrow, the
// comparison sign and the super- and subscript digits as plain characters;
// (2) a chart whose axis title is "DeltaF/F (%)" gets the same treatment on
// the chart export route; (3) plain Western text is byte-for-byte the same
// text it was.
// CONTROL: the tree before this work has no Symbol font in the PDF and
// pypdf reads "?" or garbage where the Greek was.
//
// Needs pypdf (PS_PYTHON names a python3 with it, as the suite does).
// Usage: node standalone/verify/pdf-symbols-check.mjs

import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { spawnSync } from 'node:child_process';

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

const PY = process.env.PS_PYTHON || 'python3';
const probe = spawnSync(PY, ['-c', 'import pypdf'], { encoding: 'utf8' });
if (probe.status !== 0) {
    console.error('pypdf is not importable by ' + PY + '; set PS_PYTHON');
    process.exit(2);
}
// Fonts and text of every page, read by pypdf.
function inspect(pdfPath) {
    const script = [
        'import sys, json, pypdf',
        'r = pypdf.PdfReader(sys.argv[1])',
        'fonts = set(); text = ""',
        'for p in r.pages:',
        '    res = p.get("/Resources") or {}',
        '    for k, v in (res.get("/Font") or {}).items():',
        '        fonts.add(str(v.get_object().get("/BaseFont")))',
        '    text += p.extract_text() + "\\n"',
        'print(json.dumps({"fonts": sorted(fonts), "text": text}))'
    ].join('\n');
    const r = spawnSync(PY, ['-c', script, pdfPath], { encoding: 'utf8' });
    if (r.status !== 0) throw new Error('pypdf failed: ' + r.stderr);
    return JSON.parse(r.stdout);
}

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
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ps-pdf-symbols-'));
async function exportPdf(name) {
    const bytes = await page.evaluate(async () => {
        const b = await window.PS_SHELL.exportBlob('pdf', 300, 'white');
        return Array.from(new Uint8Array(await b.arrayBuffer()));
    });
    const file = path.join(tmp, name);
    fs.writeFileSync(file, Buffer.from(bytes));
    return inspect(file);
}

console.log('case 1: a layout with Greek, arrows, comparison signs and super- and subscripts');
const SAMPLE = 'ΔF/F (%) ≤ 5 µM; IL-1β → Ca²⁺ and x₁ ✓';
await page.evaluate(sample => {
    window.PS_SHELL.addLayout();
    window.PS_SHELL.setWorkspace('layout');
    const c = window.PS_SHELL.chart();
    c.items.push({ id: 'i1', kind: 'text', text: sample, fontSize: 16, x: 60, y: 60 },
                 { id: 'i2', kind: 'box', text: 'α-synuclein', fontSize: 14, x: 60, y: 140, w: 180, h: 44,
                   fill: '#ffffff', border: 'thin', corner: 4 },
                 { id: 'i3', kind: 'text', text: 'Plain Western text, 12.5 mg/kg', fontSize: 14, x: 60, y: 220 });
    window.PS_SHELL.selectLayoutItems([]);
}, SAMPLE);
await page.waitForTimeout(400);
const lay = await exportPdf('layout.pdf');
const has = (s, part) => s.indexOf(part) !== -1;
ok(lay.fonts.some(f => /Symbol/.test(f)) && lay.fonts.some(f => /ZapfDingbats/.test(f)),
   'the PDF carries the Symbol and ZapfDingbats fonts (' + lay.fonts.join(', ') + ')');
const flat = lay.text.replace(/\s+/g, ' ');
// pypdf puts a space where one text run ends and the next begins, so a
// Greek letter and the Latin beside it may read with a space between.
ok(/Δ\s?F\/F/.test(flat) && /IL-1\s?β/.test(flat) && /α\s?-synuclein/.test(flat),
   'pypdf reads the Greek back as Greek (DeltaF/F, IL-1beta, alpha-synuclein)');
ok(has(flat, '≤ 5') && has(flat, '→'),
   'the comparison sign and the arrow come back as themselves');
ok(/Ca\s?2\s?\+/.test(flat) && /x\s?1/.test(flat),
   'the super- and subscript digits read as plain digits beside their letters (' +
   (flat.match(/Ca.{0,6}/) || [''])[0] + ')');
ok(has(flat, 'Plain Western text, 12.5 mg/kg'), 'plain text is unchanged');
ok(!/\?/.test(flat), 'nothing fell back to a question mark');

console.log('case 2: a chart whose axis title carries Greek takes the same route');
await page.evaluate(() => {
    const chart = window.PS_SHELL.charts().find(c => c.type !== 'layout');
    const opts = chart.options || (chart.options = {});
    const mod = chart.module || 'plotbuilder';
    const cur = opts[mod] || {};
    let spec = {};
    try { spec = cur.chartSpec ? JSON.parse(cur.chartSpec) : {}; } catch (e) {}
    spec.yTitleOverride = true; spec.yTitle = 'ΔF/F (%)';
    opts[mod] = Object.assign({}, cur, { chartSpec: JSON.stringify(spec) });
    window.PS_SHELL.switchChart(chart.id);
    window.PS_SHELL.setWorkspace('chart');
});
await page.waitForTimeout(1500);
const drawnTitle = await page.evaluate(() => Array.from(document.querySelectorAll('svg[data-role="gb2-chart-svg"] text'))
    .some(t => /ΔF\/F/.test(t.textContent)));
ok(drawnTitle, 'the chart draws the Greek axis title');
const chart = await exportPdf('chart.pdf');
ok(chart.fonts.some(f => /Symbol/.test(f)) && /Δ\s?F\/F/.test(chart.text.replace(/\s+/g, ' ')),
   'the chart PDF uses the Symbol font and pypdf reads DeltaF/F from it (' + chart.fonts.join(', ') + ')');

ok(errors.length === 0, 'no page errors' + (errors.length ? ' (' + errors[0] + ')' : ''));
await browser.close();
if (failures) { console.log(failures + ' failure(s)'); process.exit(1); }
console.log('pdf-symbols-check: PASS');
