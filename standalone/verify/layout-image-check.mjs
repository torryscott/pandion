// Crop, mask and adjustments on image items in Layouts (Oct 2026, from the
// Illustrations app): a crop cut from each side keeps the picture where it
// is on the page and shrinks the box to what stays visible (the canvas
// window and the export clipPath agree, the scale bar measures the visible
// pixels); a mask (rounded, ellipse) shapes the window and the frame;
// brightness, contrast, saturation, grayscale, invert, a tint by brightness
// and a cleared background preview as a filter and bake into pixels that
// the export waits for.
//
// Control: point PS_PAGE at a tree without the feature and case 1 fails at
// the missing crop fields (#ps-limg-crop-l).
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
// A 400 x 300 picture: mid gray with a white square top left and a pure
// red square bottom right, so every adjustment has a pixel to read.
await page.evaluate(async () => {
    const s = ms => new Promise(r => setTimeout(r, ms));
    window.PS_SHELL.addLayout(); await s(800);
    window.PS_SHELL.setWorkspace('layout'); await s(500);
    const cv = document.createElement('canvas'); cv.width = 400; cv.height = 300;
    const g = cv.getContext('2d');
    g.fillStyle = '#808080'; g.fillRect(0, 0, 400, 300);
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 80, 80);
    g.fillStyle = '#ff0000'; g.fillRect(320, 220, 80, 80);
    const c = window.PS_SHELL.chart();
    c.items.push({ id: 'im', kind: 'image', src: cv.toDataURL('image/png'), natW: 400, natH: 300,
                   x: 40, y: 40, w: 200, h: 150, frame: 'thin', sbShow: true, sbPerPixel: 0.5 });
    window.PS_SHELL.selectLayoutItems(['im']);
});
await page.waitForTimeout(300);
const item = async id => (await page.evaluate(() => window.PS_SHELL.chart().items)).find(i => i.id === id);
const itemNode = id => '.ps-litem[data-item-id="' + id + '"]';
const exportSvg = async () => (await page.evaluate(() => window.PS_SHELL.exportSource('white'))).svg;
async function setNum(sel, v) {
    await page.fill(sel, v);
    await page.evaluate(s => document.querySelector(s).blur(), sel);
    await page.waitForTimeout(300);
}
// Decode a data URL in the page and read one pixel of it.
const pixel = (src, x, y) => page.evaluate(([src, x, y]) => new Promise(res => {
    const im = new Image();
    im.onload = () => { const cv = document.createElement('canvas'); cv.width = im.naturalWidth; cv.height = im.naturalHeight;
        const g = cv.getContext('2d'); g.drawImage(im, 0, 0); res(Array.from(g.getImageData(x, y, 1, 1).data)); };
    im.src = src;
}), [src, x, y]);
const bakedSrc = async () => {
    for (let i = 0; i < 40; i++) {
        const s = await page.evaluate(sel => { const p = document.querySelector(sel + ' img'); return p && !p.style.filter ? p.src : null; }, itemNode('im'));
        if (s) return s;
        await page.waitForTimeout(100);
    }
    return null;
};
const origSrc = (await item('im')).src;

console.log('case 1: a crop keeps the picture in place and shrinks the box to what stays');
ok(await page.locator('#ps-limg-crop-l').count() === 1, 'the Image section carries the crop fields (none = control red)');
await setNum('#ps-limg-crop-l', '25');
let im = await item('im');
ok(im.crop && near(im.crop.l, 0.25) && near(im.w, 150) && near(im.x, 90) && near(im.h, 150) && near(im.y, 40),
   'cropping 25% from the left leaves a 150 px box starting 50 px further right (' + JSON.stringify({ x: im.x, w: im.w, crop: im.crop }) + ')');
let dom = await page.evaluate(sel => {
    const clip = document.querySelector(sel + ' .ps-limg-clip'), pic = clip.querySelector('img');
    return { overflow: getComputedStyle(clip).overflow, left: pic.style.left, width: pic.style.width, height: pic.style.height };
}, itemNode('im'));
ok(dom.overflow === 'hidden' && dom.left === '-50px' && dom.width === '200px' && dom.height === '150px',
   'the canvas draws the whole picture 50 px to the left inside a clipped window');
let svg = await exportSvg();
ok(/<clipPath id="clip-im"><rect x="90" y="40" width="150" height="150"\/><\/clipPath><g clip-path="url\(#clip-im\)"><image x="40" y="40" width="200" height="150" preserveAspectRatio="none"/.test(svg),
   'the export clips the full-size picture to the box');
const bar = await page.evaluate(sel => { const b = document.querySelector(sel + ' rect.ps-limg-bar'); return b && +b.getAttribute('width'); }, itemNode('im'));
ok(near(bar, 50), 'the scale bar still measures 50 px: 100 image pixels over the 300 that stay visible');
await setNum('#ps-limg-crop-l', '0');
im = await item('im');
ok(!('crop' in im) && near(im.w, 200) && near(im.x, 40), 'clearing the crop restores the box');

console.log('case 2: a mask shapes the window and the frame');
await page.click('[data-limg-cropshape="ellipse"]');
await page.waitForTimeout(300);
ok((await item('im')).cropShape === 'ellipse', 'the mask is stored');
dom = await page.evaluate(sel => ({ clip: document.querySelector(sel + ' .ps-limg-clip').style.clipPath,
    frame: document.querySelector(sel + ' .ps-limg-frame').tagName.toLowerCase() }), itemNode('im'));
ok(/ellipse/.test(dom.clip) && dom.frame === 'ellipse', 'the canvas window and the frame are ellipses');
svg = await exportSvg();
ok(/<clipPath id="clip-im"><ellipse cx="140" cy="115" rx="100" ry="75"\/><\/clipPath>/.test(svg) && /<ellipse[^>]*class="ps-limg-frame"/.test(svg),
   'the export clips with an ellipse and frames it as one');
await page.click('[data-limg-cropshape="rounded"]');
await page.waitForTimeout(300);
svg = await exportSvg();
ok(/<clipPath id="clip-im"><rect x="40" y="40" width="200" height="150" rx="18"\/>/.test(svg) && /<rect class="ps-limg-frame"[^>]*rx="17.5"/.test(svg),
   'a rounded mask rounds the window and the frame');
await page.click('[data-limg-cropshape="rect"]');
await page.waitForTimeout(300);
ok(!('cropShape' in (await item('im'))), 'Rectangle drops the mask field');

console.log('case 3: adjustments preview as a filter and bake into the pixels the export carries');
await setNum('#ps-limg-bright-num', '50');
ok((await item('im')).adjust.brightness === 50, 'brightness 50 is stored');
let baked = await bakedSrc();
ok(baked && baked !== origSrc, 'the baked picture replaces the source on the canvas');
let px = await pixel(baked, 200, 150);
ok(px[0] === 192 && px[1] === 192 && px[2] === 192, 'mid gray 128 rose by 64 (' + px.slice(0, 3).join(',') + ')');
await page.click('[data-limg-look="grayscale"]');
await page.waitForTimeout(300);
baked = await bakedSrc();
px = await pixel(baked, 360, 260);
ok(px[0] === px[1] && px[1] === px[2] && px[0] > 90 && px[0] < 130, 'grayscale makes the red square a gray of its luminance (' + px.slice(0, 3).join(',') + ')');
await page.click('[data-limg-look="grayscale"]');
await page.click('[data-limg-tint="on"]');
await page.waitForTimeout(300);
im = await item('im');
ok(im.adjust.tint === '#e8c15a' && await page.evaluate(() => document.getElementById('ps-limg-tintcolor').style.display) === '',
   'Tint On seeds a color and shows its chip');
baked = await bakedSrc();
px = await pixel(baked, 10, 10);
ok(px[0] === 232 && px[1] === 193 && px[2] === 90, 'the white square takes the tint at full brightness (' + px.slice(0, 3).join(',') + ')');
await page.click('[data-limg-tint="off"]');
await page.click('[data-limg-clear="white"]');
await page.waitForTimeout(300);
ok(await page.evaluate(() => document.getElementById('ps-limg-clearamt-row').style.display) === '', 'clearing white shows the Tolerance row');
baked = await bakedSrc();
const pxWhite = await pixel(baked, 10, 10), pxGray = await pixel(baked, 200, 150);
ok(pxWhite[3] === 0 && pxGray[3] === 255, 'the white square is transparent and the gray stays (' + pxWhite[3] + ', ' + pxGray[3] + ')');
svg = await exportSvg();
const href = (svg.match(/<image[^>]*href="(data:[^"]+)"/) || [])[1];
ok(href && href === baked, 'the export carries the baked pixels');
ok(/^data:image\/png/.test(href), 'as a PNG, since it holds transparency');

console.log('case 4: an export after a reopen bakes before it draws; undo; the accessible name');
await page.evaluate(() => { const c = window.PS_SHELL.chart(); c.items[0].crop = { l: 0.1, t: 0, r: 0, b: 0 }; });
const text = await page.evaluate(() => window.PS_SHELL.projectText());
await page.evaluate(t => window.PS_SHELL.openProjectText(t), text);
await page.waitForTimeout(600);
im = await item('im');
ok(im.adjust && im.adjust.brightness === 50 && im.adjust.clear === 'white' && im.crop && near(im.crop.l, 0.1),
   'the adjustment and crop come back from the project text');
const svgAfter = await exportSvg();
const hrefAfter = (svgAfter.match(/<image[^>]*href="(data:[^"]+)"/) || [])[1];
ok(hrefAfter && hrefAfter !== origSrc && (await pixel(hrefAfter, 10, 10))[3] === 0,
   'the export after reopening bakes first: its picture is adjusted, not the source');
await page.evaluate(() => window.PS_SHELL.selectLayoutItems(['im']));
await page.waitForTimeout(200);
const label = await page.evaluate(() => Array.from(document.querySelectorAll('#ps-layout-options [role="option"]'))
    .map(o => o.getAttribute('aria-label')).find(l => /^Image item/.test(l)));
ok(/cropped, adjusted/.test(label), 'the accessible name says cropped and adjusted (' + label + ')');
await page.click('[data-limg-look="invert"]');
await page.waitForTimeout(300);
ok((await item('im')).adjust.invert === true, 'Invert applies');
await page.click('#ps-lundo');
await page.waitForTimeout(300);
ok(!(await item('im')).adjust.invert, 'Undo removes it');

ok(errors.length === 0, 'no page errors (' + errors.join(' | ') + ')');
await browser.close();
console.log('layout-image-check: PASS');
