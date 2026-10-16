// Image scale bars and frames in Layouts (Oct 2026, from the Illustrations
// app): the Image rail section, a frame around the painted picture, a scale
// bar from a size per pixel with its corner, label and color, the clipped
// bar hint, a downscaled import's calibration, the canvas overlay and the
// export, an SVG source without a bar, copy and paste, the .pand round trip,
// undo, and the accessible label.
//
// Control: point PS_PAGE at a tree without the feature and case 1 fails at
// the missing Image section (#ps-layout-image-section).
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
const near = (a, b, tol = 0.02) => Math.abs(Number(a) - Number(b)) <= tol;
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
});
const items = () => page.evaluate(() => window.PS_SHELL.chart().items);
const itemNode = id => '.ps-litem[data-item-id="' + id + '"]';
const exportSvg = async () => (await page.evaluate(() => window.PS_SHELL.exportSource('white'))).svg;
// A 400 x 300 raster, so the item's 200 x 150 box paints it edge to edge.
const png = await page.evaluate(() => {
    const cv = document.createElement('canvas'); cv.width = 400; cv.height = 300;
    const g = cv.getContext('2d'); g.fillStyle = '#334455'; g.fillRect(0, 0, 400, 300);
    return cv.toDataURL('image/png');
});
await page.evaluate(src => {
    const c = window.PS_SHELL.chart();
    c.items.push({ id: 'i1', kind: 'image', src, natW: 400, natH: 300,
                   x: 40, y: 40, w: 200, h: 150 });
    window.PS_SHELL.selectLayoutItems(['i1']);
}, png);
await page.waitForTimeout(300);
const canvasDecor = id => page.evaluate(sel => {
    const read = el => el && Array.from(el.attributes).reduce((o, a) => (o[a.name] = a.value, o), {});
    const svg = document.querySelector(sel + ' svg.ps-limg-decor');
    if (!svg) return null;
    const t = svg.querySelector('text.ps-limg-bartext');
    return { frame: read(svg.querySelector('rect.ps-limg-frame')),
             bar: read(svg.querySelector('rect.ps-limg-bar')),
             text: t ? Object.assign(read(t), { content: t.textContent }) : null,
             viewBox: svg.getAttribute('viewBox') };
}, itemNode(id));
const readRail = () => page.evaluate(() => {
    const sec = document.getElementById('ps-layout-image-section');
    const pressed = attr => (document.querySelector('[' + attr + '][aria-pressed="true"]') || {}).textContent;
    return { has: !!sec, shown: sec ? sec.style.display : null,
             title: document.getElementById('ps-layout-selection-title').textContent,
             frame: pressed('data-limg-frame'), bar: pressed('data-limg-bar'),
             corner: pressed('data-limg-corner'),
             block: sec ? document.getElementById('ps-limg-scalebar').style.display : null,
             fields: sec ? document.getElementById('ps-limg-barfields').style.display : null,
             perpx: sec ? document.getElementById('ps-limg-perpx').value : null,
             len: sec ? document.getElementById('ps-limg-len').value : null,
             unit: sec ? document.getElementById('ps-limg-unit').value : null,
             unitTag: sec ? document.getElementById('ps-limg-len-unit').textContent : null,
             label: sec ? document.getElementById('ps-limg-barlabel').checked : null,
             hint: sec ? document.getElementById('ps-limg-hint').textContent : null };
});

console.log('case 1: an image item shows the Image section, frame off, bar off');
let rail = await readRail();
ok(rail.has && rail.shown === '',
   'the rail shows the Image section for an image (no section = control red)');
ok(rail.title === 'Image item' && rail.frame === 'None' && rail.bar === 'Off' &&
   rail.block === '' && rail.fields === 'none',
   'it reads frame None and scale bar Off, with the bar fields folded away');
ok(/^400 × 300 pixels\.$/.test(rail.hint), 'the hint states the pixel size (' + rail.hint + ')');
ok(await canvasDecor('i1') === null, 'nothing draws over the picture yet');

console.log('case 2: a thick frame draws inside the picture on the canvas and in the export');
await page.click('[data-limg-frame="thick"]');
await page.waitForTimeout(250);
let its = await items();
ok(its[0].frame === 'thick', 'the item carries frame: thick');
let d = await canvasDecor('i1');
ok(d && d.frame && near(d.frame.x, 1) && near(d.frame.y, 1) && near(d.frame.width, 198) &&
   near(d.frame.height, 148) && d.frame['stroke-width'] === '2' && d.frame.stroke === '#22364d' &&
   d.frame.fill === 'none' && d.viewBox === '0 0 200 150',
   'the overlay frames the picture 1 px in with a 2 px stroke (' + JSON.stringify(d.frame) + ')');
let svg = await exportSvg();
ok(/<rect[^>]*x="41"[^>]*y="41"[^>]*width="198"[^>]*height="148"[^>]*fill="none"[^>]*stroke="#22364d"[^>]*stroke-width="2"/.test(svg),
   'the export carries the frame at the item\'s page position');
ok(/scale bar/.test(svg) === false, 'no scale bar in the export yet');

console.log('case 3: the scale bar from a size per pixel, bottom right, labeled');
await page.click('[data-limg-bar="on"]');
await page.waitForTimeout(250);
rail = await readRail();
ok(rail.bar === 'On' && rail.fields === '' && rail.perpx === '1' && rail.len === '50' &&
   rail.unit === 'um' && rail.unitTag === 'µm' && rail.corner === 'BR' && rail.label === true,
   'On unfolds the fields at their defaults: 1 µm per pixel, 50 µm, bottom right, labeled');
await page.fill('#ps-limg-perpx', '0.5');
await page.dispatchEvent('#ps-limg-perpx', 'change');
await page.waitForTimeout(250);
its = await items();
ok(its[0].sbShow === true && its[0].sbPerPixel === 0.5, 'the size per pixel is stored (0.5)');
d = await canvasDecor('i1');
// 50 µm at 0.5 µm per pixel = 100 image pixels; 400 image pixels paint
// over 200 page pixels, so the bar is 50 wide. Inset and thickness follow
// the picture's smaller side (150): 7.5 and 2.1; the label face is 10.
ok(d && d.bar && near(d.bar.width, 50) && near(d.bar.height, 2.1) && near(d.bar.x, 142.5) &&
   near(d.bar.y, 140.4) && d.bar.fill === '#ffffff',
   'the bar is 50 px wide in the bottom-right corner (' + JSON.stringify(d.bar) + ')');
ok(d.text && d.text.content === '50 µm' && near(d.text.x, 167.5) && near(d.text.y, 137.4) &&
   d.text['font-weight'] === '700' && d.text['font-size'] === '10' && d.text.fill === '#ffffff' &&
   d.text['text-anchor'] === 'middle',
   'the label reads 50 µm, bold, centred over the bar');
svg = await exportSvg();
ok(/<rect[^>]*x="182\.5"[^>]*y="180\.4"[^>]*width="50"[^>]*height="2\.1"[^>]*fill="#ffffff"/.test(svg) &&
   /<text[^>]*x="207\.5"[^>]*y="177\.4"[^>]*>50 µm<\/text>/.test(svg),
   'the export draws the bar and its label at the page position');
rail = await readRail();
ok(/The bar spans 100 image pixels\./.test(rail.hint), 'the hint says how many image pixels the bar spans');

console.log('case 4: corner, unit and label');
await page.click('[data-limg-corner="tl"]');
await page.waitForTimeout(250);
d = await canvasDecor('i1');
ok(near(d.bar.x, 7.5) && near(d.bar.y, 19) && near(d.text.y, 16),
   'top left puts the bar under its label (bar y 19, label y 16)');
await page.selectOption('#ps-limg-unit', 'mm');
await page.waitForTimeout(250);
d = await canvasDecor('i1');
rail = await readRail();
ok(d.text.content === '50 mm' && near(d.bar.width, 50) && rail.unitTag === 'mm',
   'the unit relabels the bar without changing its length');
await page.uncheck('#ps-limg-barlabel');
await page.waitForTimeout(250);
d = await canvasDecor('i1');
ok(d.text === null && near(d.bar.y, 7.5), 'without the label the bar sits at the inset');
its = await items();
ok(its[0].sbCorner === 'tl' && its[0].sbUnit === 'mm' && its[0].sbLabel === false,
   'corner, unit and label are stored on the item');

console.log('case 5: a letterboxed picture is framed and measured where its pixels paint');
await page.evaluate(() => {
    const c = window.PS_SHELL.chart();
    c.items[0].h = 300;
    window.PS_SHELL.selectLayoutItems(['i1']);
});
await page.waitForTimeout(250);
d = await canvasDecor('i1');
ok(near(d.frame.y, 76) && near(d.frame.height, 148) && near(d.bar.y, 82.5) && near(d.bar.x, 7.5),
   'at 200 x 300 the picture paints at y 75, and frame and bar follow it');
await page.evaluate(() => {
    const c = window.PS_SHELL.chart();
    c.items[0].h = 150;
    window.PS_SHELL.selectLayoutItems(['i1']);
});
await page.waitForTimeout(250);

console.log('case 6: a smaller copy keeps the original\'s pixels for the calibration');
await page.evaluate(() => {
    const c = window.PS_SHELL.chart();
    c.items[0].origW = 1600; c.items[0].origH = 1200;
    window.PS_SHELL.selectLayoutItems(['i1']);
});
await page.waitForTimeout(250);
d = await canvasDecor('i1');
rail = await readRail();
ok(near(d.bar.width, 12.5), 'the bar measures against 1600 original pixels (12.5 px wide)');
ok(/1600 × 1200 pixels as imported; the size per pixel refers to those\./.test(rail.hint),
   'the hint says which pixels the calibration refers to');
await page.evaluate(() => {
    const c = window.PS_SHELL.chart();
    delete c.items[0].origW; delete c.items[0].origH;
    window.PS_SHELL.selectLayoutItems(['i1']);
});
await page.waitForTimeout(250);

console.log('case 7: a bar wider than the picture is held to its width and flagged');
await page.fill('#ps-limg-len', '1000');
await page.dispatchEvent('#ps-limg-len', 'change');
await page.waitForTimeout(250);
d = await canvasDecor('i1');
rail = await readRail();
ok(near(d.bar.width, 185) && /held to the picture's width/.test(rail.hint),
   'the bar stops at the inset on both sides and the hint says why');
await page.fill('#ps-limg-len', '50');
await page.dispatchEvent('#ps-limg-len', 'change');
await page.waitForTimeout(250);
d = await canvasDecor('i1');
ok(near(d.bar.width, 50), 'a sensible length draws true again');

console.log('case 8: an SVG source gets a frame but no scale bar');
await page.evaluate(() => {
    const c = window.PS_SHELL.chart();
    const svgSrc = 'data:image/svg+xml,' + encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="80">' +
        '<rect width="100" height="80" fill="#88aabb"/></svg>');
    c.items.push({ id: 'i2', kind: 'image', src: svgSrc, natW: 100, natH: 80,
                   x: 300, y: 40, w: 100, h: 80 });
    window.PS_SHELL.selectLayoutItems(['i2']);
});
await page.waitForTimeout(300);
rail = await readRail();
ok(rail.shown === '' && rail.block === 'none' && rail.frame === 'None',
   'the Image section shows, the scale bar block steps aside');
await page.click('[data-limg-frame="thin"]');
await page.waitForTimeout(250);
d = await canvasDecor('i2');
ok(d && d.frame && d.frame['stroke-width'] === '1' && !d.bar, 'a thin frame draws, and no bar');
svg = await exportSvg();
ok(/<rect[^>]*x="300\.5"[^>]*y="40\.5"[^>]*width="99"[^>]*height="79"[^>]*fill="none"[^>]*stroke="#22364d"[^>]*stroke-width="1"/.test(svg),
   'the export frames the inlined SVG picture too');

console.log('case 9: copy and paste, the .pand round trip, undo, the accessible label');
await page.evaluate(() => window.PS_SHELL.selectLayoutItems(['i1']));
await page.waitForTimeout(200);
await page.evaluate(() => window.PS_SHELL.layCopySelected(false));
await page.evaluate(() => window.PS_SHELL.layPasteClipboard());
await page.waitForTimeout(300);
its = await items();
const copy = its[its.length - 1];
ok(its.length === 3 && copy.id !== 'i1' && copy.sbShow === true && copy.sbPerPixel === 0.5 &&
   copy.sbCorner === 'tl' && copy.sbUnit === 'mm' && copy.sbLabel === false && copy.frame === 'thick',
   'the pasted copy carries the frame and the whole calibration');
const text = await page.evaluate(() => window.PS_SHELL.projectText());
await page.evaluate(t => window.PS_SHELL.openProjectText(t), text);
await page.waitForTimeout(600);
const back = await page.evaluate(() => {
    const lay = window.PS_SHELL.charts().filter(c => c.type === 'layout');
    const doc = lay[lay.length - 1];
    return doc.items.find(i => i.id === 'i1');
});
ok(back && back.frame === 'thick' && back.sbShow === true && back.sbPerPixel === 0.5 &&
   back.sbUnit === 'mm' && back.sbCorner === 'tl' && back.sbLabel === false,
   'the project text keeps every field through save and open');
// The reopened project lands on the layout, the active chart of the saved
// text; the probe carries on there.
ok(await page.evaluate(() => window.PS_SHELL.chart().type === 'layout' &&
   !!window.PS_SHELL.chart().items.find(i => i.id === 'i1')),
   'the reopened project shows the layout');
await page.evaluate(() => window.PS_SHELL.selectLayoutItems(['i1']));
await page.waitForTimeout(200);
await page.click('[data-limg-frame="thin"]');
await page.waitForTimeout(250);
its = await items();
ok(its.find(i => i.id === 'i1').frame === 'thin', 'Thin applies');
await page.click('#ps-lundo');
await page.waitForTimeout(300);
its = await items();
ok(its.find(i => i.id === 'i1').frame === 'thick', 'Undo restores the thick frame (one step)');
await page.check('#ps-limg-barlabel');
await page.waitForTimeout(250);
// The labels live on the semantic listbox's options, not the canvas nodes.
const aria = await page.evaluate(() => Array.from(
    document.querySelectorAll('#ps-layout-options [role="option"]'))
    .map(o => o.getAttribute('aria-label')).find(l => /^Image item/.test(l)));
ok(/Image item, framed, scale bar 50 mm/.test(aria),
   'the accessible label names the frame and the bar (' + aria + ')');
const desc = (await exportSvg()).match(/<desc[^>]*>([^<]*)<\/desc>/);
ok(desc && /added images \(2 with a scale bar\)/.test(desc[1]),
   'the export description counts the scale bars (' + (desc && desc[1]) + ')');

ok(errors.length === 0, 'no page errors (' + errors.join(' | ') + ')');
await browser.close();
console.log('image-decor-check: PASS');
