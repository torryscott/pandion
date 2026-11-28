// Magnified views in Layouts (Oct 2026, from the Illustrations app): a
// frame on a picture, an inset that shows the frame's region larger, two
// lines between them; the inset's crop and height follow the frame on
// every render and export, the inset's width sets the magnification, the
// pieces delete together, copies link among themselves, undo removes the
// whole view, and the pieces carry their own accessible names.
//
// Control: point PS_PAGE at a tree without the feature and case 1 fails at
// the missing PS_SHELL.layMagnify.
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
const near = (a, b, tol = 0.6) => Math.abs(Number(a) - Number(b)) <= tol;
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
    const cv = document.createElement('canvas'); cv.width = 400; cv.height = 300;
    const g = cv.getContext('2d'); g.fillStyle = '#334455'; g.fillRect(0, 0, 400, 300);
    const c = window.PS_SHELL.chart();
    c.items.push({ id: 'im', kind: 'image', src: cv.toDataURL('image/png'), natW: 400, natH: 300, x: 40, y: 40, w: 200, h: 150 });
    window.PS_SHELL.selectLayoutItems(['im']);
});
await page.waitForTimeout(300);
const items = () => page.evaluate(() => window.PS_SHELL.chart().items);
const item = async id => (await items()).find(i => i.id === id);
const sel = () => page.evaluate(() => window.PS_SHELL.laySelectedIds());
const exportSvg = async () => (await page.evaluate(() => window.PS_SHELL.exportSource('white'))).svg;
const aria = re => page.evaluate(src => Array.from(document.querySelectorAll('#ps-layout-options [role="option"]'))
    .map(o => o.getAttribute('aria-label')).filter(l => new RegExp(src).test(l)), re.source);

console.log('case 1: Magnify a region adds a frame, an inset and two lines, as one step');
ok(await page.evaluate(() => typeof window.PS_SHELL.layMagnify === 'function'), 'the shell can magnify (none = control red)');
const frameId = await page.evaluate(() => window.PS_SHELL.layMagnify('im'));
await page.waitForTimeout(300);
let its = await items();
const frame = its.find(i => i.id === frameId);
const inset = its.find(i => i.kind === 'image' && i.id !== 'im');
const lines = its.filter(i => i.kind === 'arrow');
ok(its.length === 5 && frame && frame.kind === 'box' && frame.fill === 'none' && frame.borderColor === '#d43d33' &&
   frame.lens && frame.lens.source === 'im' && frame.lens.inset === inset.id,
   'a red, unfilled frame on the picture carries the view (' + its.length + ' items)');
ok(frame.w === 45 && frame.h === 45 && near(frame.x, 117.5, 1) && near(frame.y, 92.5, 1),
   'the frame is 30% of the picture\'s short side, centred on it');
ok(inset.src === (await item('im')).src && inset.x >= 264 && inset.y === 40 && inset.w === 113 && near(inset.h, 113) &&
   inset.frame === 'thick' && inset.frameColor === '#d43d33',
   'the inset is a copy of the picture beside it, 2.5 frames wide, framed in red');
// The frame lands on whole pixels, so the region is read from where it is.
ok(inset.crop && near(inset.crop.l, (frame.x - 40) / 200, 0.001) && near(inset.crop.t, (frame.y - 40) / 150, 0.001) &&
   near(inset.crop.r, 1 - (frame.x + 45 - 40) / 200, 0.001) && near(inset.crop.b, 1 - (frame.y + 45 - 40) / 150, 0.001),
   'the inset is cropped to the frame\'s region of the picture (' + JSON.stringify(inset.crop) + ')');
ok(lines.length === 2 && lines.every(l => l.lensLine === frameId && l.heads === 'none' && l.color === '#d43d33'),
   'two red headless lines carry the frame\'s id');
ok(near(lines[0].x + lines[0].ax, frame.x + 45, 1) && near(lines[0].y + lines[0].ay, frame.y, 1) &&
   near(lines[0].x + lines[0].bx, inset.x, 1) && near(lines[0].y + lines[0].by, inset.y, 1),
   'the first line runs from the frame\'s top right to the inset\'s top left');
ok((await sel()).join() === frameId, 'the frame is selected');
const names = await aria(/Magnif/);
ok(names.length === 4 && names.some(n => /^Magnifier frame/.test(n)) && names.some(n => /^Magnified view/.test(n)) &&
   names.filter(n => /^Magnifier line/.test(n)).length === 2, 'the four pieces are named for what they are');

console.log('case 2: the frame drives the view; the inset\'s width sets the magnification');
await page.evaluate((id) => {
    const c = window.PS_SHELL.chart();
    const f = c.items.find(i => i.id === id); f.x = 40; f.y = 40; f.w = 100; f.h = 50;
    window.PS_SHELL.selectLayoutItems([id]);
}, frameId);
await page.waitForTimeout(300);
let ins = await item(inset.id);
ok(near(ins.crop.l, 0, 0.001) && near(ins.crop.t, 0, 0.001) && near(ins.crop.r, 0.5, 0.001) && near(ins.crop.b, 2 / 3, 0.001) &&
   near(ins.h, 113 / 2),
   'moving and resizing the frame re-crops the inset and keeps its shape (' + JSON.stringify(ins.crop) + ', h ' + ins.h + ')');
await page.evaluate((id) => {
    const c = window.PS_SHELL.chart();
    c.items.find(i => i.id === id).w = 300;
    window.PS_SHELL.selectLayoutItems([id]);
}, inset.id);
await page.waitForTimeout(300);
ins = await item(inset.id);
ok(near(ins.h, 150), 'a wider inset grows taller in the frame\'s proportions (' + ins.h + ')');
const disabled = await page.evaluate(() => document.getElementById('ps-limg-crop-l').disabled);
ok(disabled === true, 'the inset\'s crop fields are read-only: the frame sets them');
let svg = await exportSvg();
ok(/<rect[^>]*fill="none"[^>]*stroke="#d43d33"[^>]*stroke-width="2"/.test(svg) &&
   (svg.match(/stroke="#d43d33" stroke-width="0\.75"/g) || []).length === 2 && /<clipPath id="clip-/.test(svg),
   'the export draws the frame, the two lines and the clipped inset');

console.log('case 3: the pieces delete together; a copy links among itself; undo');
await page.evaluate((id) => window.PS_SHELL.selectLayoutItems([id]), inset.id);
await page.evaluate(() => window.PS_SHELL.layCopySelected(false));
await page.evaluate((ids) => window.PS_SHELL.selectLayoutItems(ids), ['im', frameId, inset.id].concat(lines.map(l => l.id)));
await page.waitForTimeout(200);
await page.evaluate(() => window.PS_SHELL.layCopySelected(false));
await page.evaluate(() => window.PS_SHELL.layPasteClipboard());
await page.waitForTimeout(400);
its = await items();
const copies = its.filter(i => !['im', frameId, inset.id].concat(lines.map(l => l.id)).includes(i.id));
const cFrame = copies.find(i => i.kind === 'box'), cInset = copies.find(i => i.kind === 'image' && i.id !== cFrame.lens.source);
ok(copies.length === 5 && cFrame.lens && copies.some(i => i.id === cFrame.lens.source) && cInset && cFrame.lens.inset === cInset.id &&
   copies.filter(i => i.kind === 'arrow').every(l => l.lensLine === cFrame.id),
   'the pasted view links to its own copies, not the originals');
await page.evaluate((id) => window.PS_SHELL.selectLayoutItems([id]), cFrame.id);
await page.evaluate(() => window.PS_SHELL.runCommand('delete-selection'));
await page.waitForTimeout(400);
its = await items();
ok(!its.find(i => i.id === cFrame.id) && !its.find(i => i.kind === 'arrow' && i.lensLine === cFrame.id) && its.find(i => i.id === cInset.id),
   'deleting a frame takes its lines; the inset stays as a plain picture');
await page.evaluate((id) => window.PS_SHELL.selectLayoutItems([id]), inset.id);
await page.evaluate(() => window.PS_SHELL.runCommand('delete-selection'));
await page.waitForTimeout(400);
its = await items();
ok(!its.find(i => i.id === frameId) && !its.find(i => i.kind === 'arrow' && i.lensLine === frameId) && its.find(i => i.id === 'im'),
   'deleting the inset takes the frame and its lines; the picture stays');
const before = its.length;
await page.evaluate(() => window.PS_SHELL.selectLayoutItems(['im']));
await page.evaluate(() => window.PS_SHELL.runCommand('insert-magnify'));
await page.waitForTimeout(300);
ok((await items()).length === before + 4, 'Insert > Magnified view works on the selected picture');
await page.click('#ps-lundo');
await page.waitForTimeout(300);
ok((await items()).length === before, 'Undo removes the whole view in one step');
await page.evaluate(() => window.PS_SHELL.selectLayoutItems(['im']));
await page.evaluate(() => window.PS_SHELL.runCommand('insert-magnify'));
await page.waitForTimeout(300);
const f2 = (await items()).find(i => i.kind === 'box' && i.lens);
await page.evaluate((id) => window.PS_SHELL.layRemoveMagnifier(id), f2.lens.inset);
await page.waitForTimeout(300);
ok((await items()).length === before, 'Remove the magnified view from the inset drops all four pieces');

ok(errors.length === 0, 'no page errors (' + errors.join(' | ') + ')');
await browser.close();
console.log('layout-lens-check: PASS');
