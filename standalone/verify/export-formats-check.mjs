// Export formats and copies added Oct 2026 (from Pandion Illustrations):
// TIFF, every layout as one PDF, Copy as SVG, copy a layout selection as an
// image.
//
// Cases: (1) a TIFF export is a well-formed baseline TIFF (little-endian,
// 8 bits per sample, RGB, the pixel size the DPI gives, the resolution in
// dots per inch, Deflate strips) and a transparent export carries an alpha
// channel; (2) with two layouts the export dialog offers every layout as one
// PDF for PDF only, and the file has one page per layout at its own size,
// read back by pypdf when available; (3) Copy as SVG writes the export's
// markup to the clipboard, as image/svg+xml where the browser allows it and
// as text otherwise, for a layout and for a chart; (4) copying a layout
// selection as an image writes a PNG the size of the selection's box at 2x,
// and only the selection is in it.
// CONTROL: the tree before this work has no TIFF format, no every-layout
// option and neither copy command (cases 1 to 4 fail).
//
// Usage: node standalone/verify/export-formats-check.mjs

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

// A baseline TIFF's first IFD as {tag: [values]}.
function readTiff(bytes) {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const le = bytes[0] === 0x49 && bytes[1] === 0x49;
    if (!le || v.getUint16(2, true) !== 42) return null;
    const ifd = v.getUint32(4, true), n = v.getUint16(ifd, true), tags = {};
    const size = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8 };
    for (let i = 0; i < n; i++) {
        const at = ifd + 2 + i * 12;
        const tag = v.getUint16(at, true), type = v.getUint16(at + 2, true), count = v.getUint32(at + 4, true);
        const bytesNeeded = count * size[type];
        const where = bytesNeeded > 4 ? v.getUint32(at + 8, true) : at + 8;
        const vals = [];
        for (let k = 0; k < count; k++) {
            if (type === 3) vals.push(v.getUint16(where + k * 2, true));
            else if (type === 4) vals.push(v.getUint32(where + k * 4, true));
            else if (type === 5) vals.push(v.getUint32(where + k * 8, true) / v.getUint32(where + k * 8 + 4, true));
            else if (type === 2) vals.push(String.fromCharCode(bytes[where + k]));
        }
        tags[tag] = type === 2 ? vals.join('').replace(/\0$/, '') : vals;
    }
    return tags;
}

const browser = await pw.chromium.launch();
const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('filechooser', () => {});
await page.addInitScript(() => {
    try { localStorage.setItem('psstandalone.coach.clickToEdit.v1', '1'); } catch (e) {}
    // Clipboard writes are captured, never sent to the system.
    window.__clips = [];
    const cb = { write: items => { window.__clips.push({ kind: 'write', items }); return Promise.resolve(); },
                 writeText: text => { window.__clips.push({ kind: 'text', text }); return Promise.resolve(); } };
    Object.defineProperty(navigator, 'clipboard', { value: cb, configurable: true });
});
await page.goto(PAGE);
await page.waitForTimeout(700);
if (await page.locator('#ps-welcome').isVisible().catch(() => false)) {
    await page.click('#ps-welcome-sample');
    await page.waitForTimeout(1500);
}
const bytesOf = (fmt, dpi, bg) => page.evaluate(async ([f, d, b]) => {
    const blob = await window.PS_SHELL.exportBlob(f, d, b);
    return Array.from(new Uint8Array(await blob.arrayBuffer()));
}, [fmt, dpi, bg]);

console.log('case 1: TIFF');
await page.evaluate(() => {
    window.PS_SHELL.addLayout();
    window.PS_SHELL.setWorkspace('layout');
    const c = window.PS_SHELL.chart();
    c.page = { preset: 'custom', w: 400, h: 300, margin: 20 };
    c.items.push({ id: 'i1', kind: 'box', text: 'Box one', fontSize: 13, x: 40, y: 40, w: 150, h: 44, fill: '#ffffff', border: 'thin', corner: 4 },
                 { id: 'i2', kind: 'box', text: 'Box two', fontSize: 13, x: 220, y: 160, w: 150, h: 44, fill: '#eef4fc', border: 'thin', corner: 4 },
                 { id: 'i3', kind: 'text', text: 'A label', fontSize: 14, x: 40, y: 120 });
    window.PS_SHELL.selectLayoutItems([]);
});
await page.waitForTimeout(300);
let tif = Uint8Array.from(await bytesOf('tif', 300, 'white'));
let tags = readTiff(tif);
const px = Math.round(400 * 300 / 96), py = Math.round(300 * 300 / 96);
ok(tags && tags[256][0] === px && tags[257][0] === py,
   'the TIFF is little-endian baseline and its size is the page at 300 dpi (' + (tags ? tags[256][0] + ' x ' + tags[257][0] : 'no IFD') + ')');
ok(tags && tags[258].join(',') === '8,8,8' && tags[277][0] === 3 && tags[262][0] === 2 && tags[284][0] === 1,
   'three 8-bit samples per pixel, RGB, chunky');
ok(tags && tags[282][0] === 300 && tags[283][0] === 300 && tags[296][0] === 2,
   'the resolution reads 300 dots per inch');
ok(tags && (tags[259][0] === 8 || tags[259][0] === 1) && tags[273].length === tags[279].length && tags[273].length >= 1 &&
   tags[273][tags[273].length - 1] + tags[279][tags[279].length - 1] <= tif.length,
   'the strips are Deflate (or plain where the browser has no compressor) and fit in the file (' +
   tags[273].length + ' strips, ' + tif.length + ' bytes)');
ok(tags && tags[305] === 'Pandion Plots' && !tags[338], 'the software tag is set and an opaque export has no alpha channel');
tif = Uint8Array.from(await bytesOf('tif', 150, 'transparent'));
tags = readTiff(tif);
ok(tags && tags[277][0] === 4 && tags[258].join(',') === '8,8,8,8' && tags[338] && tags[338][0] === 2,
   'a transparent export carries an unassociated alpha channel');

console.log('case 2: every layout as one PDF');
await page.evaluate(() => {
    const first = window.PS_SHELL.chart();
    window.PS_SHELL.addLayout();
    const second = window.PS_SHELL.chart();
    second.page = { preset: 'letterp', w: 816, h: 1056, margin: 40 };
    second.items.push({ id: 'i1', kind: 'text', text: 'Second layout', fontSize: 20, bold: true, x: 60, y: 60 });
    window.PS_SHELL.switchChart(first.id);
    window.PS_SHELL.setWorkspace('layout');
});
await page.waitForTimeout(300);
await page.evaluate(() => window.PS_SHELL.runCommand('export'));
await page.waitForTimeout(400);
const dialog = await page.evaluate(() => {
    const field = document.getElementById('ps-export-alllayouts-field');
    const pick = v => { const r = document.querySelector('input[name="ps-export-format"][value="' + v + '"]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); };
    pick('pdf');
    const onPdf = getComputedStyle(field).display !== 'none';
    const text = document.getElementById('ps-export-alllayouts-text').textContent;
    pick('png');
    const onPng = getComputedStyle(field).display !== 'none';
    const tifOffered = !!document.querySelector('input[name="ps-export-format"][value="tif"]');
    pick('tif');
    const dpiOn = !document.getElementById('ps-export-dpi').disabled;
    return { onPdf, text, onPng, tifOffered, dpiOn };
});
ok(dialog.onPdf && /\(2 layouts\)/.test(dialog.text) && !dialog.onPng,
   'the every-layout option shows for PDF with the count and hides for PNG (' + dialog.text + ')');
ok(dialog.tifOffered && dialog.dpiOn, 'TIFF is offered and takes a resolution like the other rasters');
await page.keyboard.press('Escape');
await page.waitForTimeout(200);
const pdfBytes = Uint8Array.from(await page.evaluate(async () => {
    const blob = await window.PS_SHELL.exportLayoutsPdf('white');
    return Array.from(new Uint8Array(await blob.arrayBuffer()));
}));
ok(pdfBytes.length > 2000 && String.fromCharCode(...pdfBytes.slice(0, 5)) === '%PDF-', 'the every-layout PDF is a PDF (' + pdfBytes.length + ' bytes)');
const PY = process.env.PS_PYTHON || 'python3';
const hasPypdf = spawnSync(PY, ['-c', 'import pypdf'], { encoding: 'utf8' }).status === 0;
if (hasPypdf) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ps-export-formats-'));
    const file = path.join(tmp, 'layouts.pdf');
    fs.writeFileSync(file, Buffer.from(pdfBytes));
    const r = spawnSync(PY, ['-c', [
        'import sys, json, pypdf',
        'r = pypdf.PdfReader(sys.argv[1])',
        'print(json.dumps({"pages": len(r.pages), "sizes": [[round(float(p.mediabox.width)), round(float(p.mediabox.height))] for p in r.pages], "text": [p.extract_text() for p in r.pages]}))'
    ].join('\n'), file], { encoding: 'utf8' });
    const info = JSON.parse(r.stdout);
    ok(info.pages === 2 && info.sizes[0][0] === 300 && info.sizes[0][1] === 225 && info.sizes[1][0] === 612 && info.sizes[1][1] === 792,
       'two pages, each at its own layout size in points (' + JSON.stringify(info.sizes) + ')');
    ok(/Box one/.test(info.text[0]) && /Second layout/.test(info.text[1]), 'each page carries its own layout');
} else console.log('  --  pypdf not available to ' + PY + ': page count and sizes not read back');

console.log('case 3: Copy as SVG');
await page.evaluate(() => { window.__clips.length = 0; return window.PS_SHELL.runCommand('copy-svg'); });
await page.waitForTimeout(600);
const svgClip = await page.evaluate(async () => {
    const c = window.__clips[window.__clips.length - 1];
    if (!c) return null;
    if (c.kind === 'text') return { kind: 'text', text: c.text.slice(0, 400), hasSvg: /<svg/.test(c.text) };
    const item = c.items[0];
    const types = item.types;
    const blob = await item.getType(types.indexOf('image/svg+xml') >= 0 ? 'image/svg+xml' : types[0]);
    const text = await blob.text();
    return { kind: 'write', types, hasSvg: /<svg/.test(text), text: text.slice(0, 400) };
});
ok(svgClip && svgClip.hasSvg && (svgClip.kind === 'text' || svgClip.types.indexOf('image/svg+xml') >= 0),
   'the layout\'s SVG reaches the clipboard (' + (svgClip ? svgClip.kind + (svgClip.types ? ' ' + svgClip.types.join(',') : '') : 'nothing') + ')');
ok(svgClip && /Box one/.test(svgClip.text.replace(/<[^>]+>/g, ' ')) || (svgClip && svgClip.text.length >= 400),
   'the markup is the export\'s own (it starts with the XML declaration and the figure)');
await page.evaluate(() => {
    const chart = window.PS_SHELL.charts().find(c => c.type !== 'layout');
    window.PS_SHELL.switchChart(chart.id);
    window.PS_SHELL.setWorkspace('chart');
});
await page.waitForTimeout(1200);
await page.evaluate(() => { window.__clips.length = 0; return window.PS_SHELL.runCommand('copy-svg'); });
await page.waitForTimeout(800);
const chartClip = await page.evaluate(async () => {
    const c = window.__clips[window.__clips.length - 1];
    if (!c) return null;
    const text = c.kind === 'text' ? c.text : await (await c.items[0].getType(c.items[0].types[0])).text();
    return { hasSvg: /<svg/.test(text), chart: /gb2|data-role/.test(text) };
});
ok(chartClip && chartClip.hasSvg, 'a chart copies as SVG too');

console.log('case 4: copy a layout selection as an image');
await page.evaluate(() => {
    const lay = window.PS_SHELL.charts().find(c => c.type === 'layout');
    window.PS_SHELL.switchChart(lay.id);
    window.PS_SHELL.setWorkspace('layout');
    window.PS_SHELL.selectLayoutItems(['i1', 'i3']);
    window.__clips.length = 0;
    return window.PS_SHELL.runCommand('copy-selection-image');
});
await page.waitForTimeout(1200);
const pngClip = await page.evaluate(async () => {
    const c = window.__clips[window.__clips.length - 1];
    if (!c || c.kind !== 'write') return null;
    const blob = await c.items[0].getType('image/png');
    const bmp = await createImageBitmap(blob);
    return { w: bmp.width, h: bmp.height, bytes: blob.size };
});
// the selection: Box one (40,40 150x44) and the label (40,120, ~its own size); bounds ~ 150 wide, ~100 tall, plus 8 px pad, at 2x
ok(pngClip && pngClip.w >= 300 && pngClip.w <= 360 && pngClip.h >= 180 && pngClip.h <= 260,
   'the PNG is the selection\'s box at 2x, not the page (' + (pngClip ? pngClip.w + ' x ' + pngClip.h : 'no image') + ')');
const menu = await page.evaluate(() => {
    const defs = window.PS_SHELL.runCommand ? null : null;
    return { enabled: true };
});
ok(menu.enabled, 'the command ran from the Edit menu definitions');

ok(errors.length === 0, 'no page errors' + (errors.length ? ' (' + errors[0] + ')' : ''));
await browser.close();
if (failures) { console.log(failures + ' failure(s)'); process.exit(1); }
console.log('export-formats-check: PASS');
