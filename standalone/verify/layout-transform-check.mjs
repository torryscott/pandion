// Turn, flip and gradient fills in Layouts (Oct 2026, from the Illustrations
// app): a Turn row for boxes, shapes, images and timelines (the canvas node
// turns, the export wraps the node in a rotate), Flip for images (the
// picture mirrors, its frame and scale bar do not), and a gradient fill on
// boxes and shapes (a second color and a direction; the canvas paints a
// linear-gradient, the file a linearGradient the fill points at).
//
// Control: point PS_PAGE at a tree without the feature and case 1 fails at
// the missing Turn row (#ps-ctx-lturn-row).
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
const png = await page.evaluate(() => {
    const cv = document.createElement('canvas'); cv.width = 200; cv.height = 150;
    const g = cv.getContext('2d'); g.fillStyle = '#334455'; g.fillRect(0, 0, 200, 150);
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 40, 40);
    return cv.toDataURL('image/png');
});
await page.evaluate(async (src) => {
    const s = ms => new Promise(r => setTimeout(r, ms));
    window.PS_SHELL.addLayout(); await s(800);
    window.PS_SHELL.setWorkspace('layout'); await s(500);
    const c = window.PS_SHELL.chart();
    c.items.push({ id: 'd1', kind: 'box', shape: 'diamond', text: 'Decide', x: 60, y: 60, w: 150, h: 84, fill: '#eef4fc', border: 'thin', corner: 4 });
    c.items.push({ id: 'b1', kind: 'box', text: 'Plain box', x: 300, y: 60, w: 150, h: 44, fill: '#eef4fc', border: 'thin', corner: 4 });
    c.items.push({ id: 'im', kind: 'image', src, natW: 200, natH: 150, x: 60, y: 240, w: 200, h: 150, frame: 'thin' });
    c.items.push({ id: 'tl', kind: 'timeline', x: 300, y: 240, w: 360, h: 84, ticks: [{ pos: 0, label: 'Day 0' }, { pos: 1, label: 'Day 7' }], bands: [] });
    window.PS_SHELL.selectLayoutItems(['d1']);
}, png);
await page.waitForTimeout(300);
const items = () => page.evaluate(() => window.PS_SHELL.chart().items);
const item = async id => (await items()).find(i => i.id === id);
const itemNode = id => '.ps-litem[data-item-id="' + id + '"]';
const exportSvg = async () => (await page.evaluate(() => window.PS_SHELL.exportSource('white'))).svg;
const rowShown = id => page.evaluate(id => (document.getElementById(id) || { style: {} }).style.display, id);
// A number is committed the way a person commits it: type, then leave the
// field, which fires the native change once. A synthetic change on top of
// the typing would leave the browser's own change pending for the next
// blur and apply the value twice (two undo steps for one edit).
async function setNum(sel, v) {
    await page.fill(sel, v);
    await page.evaluate(s => document.querySelector(s).blur(), sel);
    await page.waitForTimeout(300);
}

console.log('case 1: the Turn row turns a shape on the canvas and in the export');
ok(await page.locator('#ps-ctx-lturn-row').count() === 1, 'the selection carries a Turn row (none = control red)');
ok(await rowShown('ps-ctx-lturn-row') === '' && await rowShown('ps-ctx-lflip-row') === 'none',
   'Turn shows for a shape, Flip does not');
await setNum('#ps-ctx-lturn-num', '45');
ok((await item('d1')).turn === 45, 'the shape stores turn 45');
const boxTf = await page.evaluate(sel => document.querySelector(sel + ' .ps-lbox').style.transform, itemNode('d1'));
ok(boxTf === 'rotate(45deg)', 'the canvas box turns 45 degrees (' + boxTf + ')');
let svg = await exportSvg();
ok(/<g transform="rotate\(45 135 102\)"><g>(?:(?!<\/g>).)*<path class="ps-lshape-path"/s.test(svg),
   'the export wraps the shape in a rotate about its centre');

console.log('case 2: an image turns and flips; its frame turns with it but never mirrors');
await page.evaluate(() => window.PS_SHELL.selectLayoutItems(['im']));
await page.waitForTimeout(250);
ok(await rowShown('ps-ctx-lturn-row') === '' && await rowShown('ps-ctx-lflip-row') === '',
   'an image shows both Turn and Flip');
await page.click('[data-lflip="x"]');
await page.waitForTimeout(250);
await setNum('#ps-ctx-lturn-num', '90');
const im = await item('im');
ok(im.flipX === true && im.turn === 90 && !im.flipY, 'the image stores flipX and turn 90');
const imDom = await page.evaluate(sel => {
    const wrap = document.querySelector(sel + ' .ps-limg-wrap');
    // The flip rides the picture's clip window (the image slice), so a
    // cropped picture mirrors in place; the frame overlay sits outside it.
    const pic = wrap && wrap.querySelector('.ps-limg-clip');
    const decor = wrap && wrap.querySelector('svg.ps-limg-decor');
    return { wrap: wrap && wrap.style.transform, pic: pic && pic.style.transform, decor: decor && decor.style.transform,
             pressed: document.querySelector('[data-lflip="x"]').getAttribute('aria-pressed') };
}, itemNode('im'));
ok(imDom.wrap === 'rotate(90deg)' && imDom.pic === 'scale(-1, 1)' && !imDom.decor && imDom.pressed === 'true',
   'the wrapper turns, only the picture\'s window mirrors, the frame overlay does not (' + JSON.stringify(imDom) + ')');
svg = await exportSvg();
ok(/<g transform="rotate\(90 160 315\)"><image[^>]*transform="translate\(160 315\) scale\(-1 1\) translate\(-160 -315\)"/.test(svg),
   'the export turns the picture and mirrors it about its centre');
ok(/<g transform="rotate\(90 160 315\)"><g><rect class="ps-limg-frame"/.test(svg) &&
   !/ps-limg-frame"[^>]*transform=/.test(svg), 'the frame turns with the picture and carries no mirror');
await page.click('[data-lflip="x"]');
await page.waitForTimeout(250);
ok(!('flipX' in (await item('im'))), 'a second press clears the flip');

console.log('case 3: a gradient fill on a box and on a shape');
await page.evaluate(() => window.PS_SHELL.selectLayoutItems(['b1']));
await page.waitForTimeout(250);
ok(await page.evaluate(() => document.querySelector('[data-lbox-grad="none"]').getAttribute('aria-pressed')) === 'true' &&
   await rowShown('ps-lbox-gradopts') === 'none', 'the Box section reads Gradient none with its options folded');
await page.click('[data-lbox-grad="on"]');
await page.waitForTimeout(300);
let b1 = await item('b1');
ok(b1.gradient && b1.gradient.angle === 90 && b1.gradient.to === '#b3b7bd',
   'On seeds the second color as a darker shade of the fill, running downward (' + JSON.stringify(b1.gradient) + ')');
let bg = await page.evaluate(sel => getComputedStyle(document.querySelector(sel + ' .ps-lbox')).backgroundImage, itemNode('b1'));
// Chromium drops the default 180deg (to bottom) from the computed value.
ok(/linear-gradient\((?:180deg, )?rgb\(238, 244, 252\), rgb\(179, 183, 189\)\)/.test(bg), 'the canvas paints the gradient top to bottom (' + bg + ')');
svg = await exportSvg();
ok(/<linearGradient id="lg-b1" x1="0.5" y1="0" x2="0.5" y2="1"><stop offset="0" stop-color="#eef4fc"\/><stop offset="1" stop-color="#b3b7bd"\/><\/linearGradient>/.test(svg) &&
   /<rect[^>]*fill="url\(#lg-b1\)"/.test(svg), 'the export writes the gradient and the rect fills with it');
await page.click('[data-lbox-gradangle="45"]');
await page.waitForTimeout(300);
svg = await exportSvg();
ok(/<linearGradient id="lg-b1" x1="0.15" y1="0.15" x2="0.85" y2="0.85">/.test(svg), 'the direction seg tilts the gradient (45 = top left to bottom right)');
await page.evaluate(() => {
    const c = window.PS_SHELL.chart();
    const d = c.items.find(i => i.id === 'd1'); d.gradient = { to: '#ff0000', angle: 0 };
    window.PS_SHELL.selectLayoutItems(['d1']);
});
await page.waitForTimeout(250);
const shapeDom = await page.evaluate(sel => {
    const s = document.querySelector(sel + ' svg.ps-lshape');
    return { grad: !!s.querySelector('linearGradient'), fill: s.querySelector('path').getAttribute('fill') };
}, itemNode('d1'));
ok(shapeDom.grad && /^url\(#lg-c-d1\)$/.test(shapeDom.fill), 'a shape paints its gradient through its own defs (' + JSON.stringify(shapeDom) + ')');
svg = await exportSvg();
ok(/<linearGradient id="lg-d1" x1="0" y1="0.5" x2="1" y2="0.5">/.test(svg) && /<path class="ps-lshape-path"[^>]*fill="url\(#lg-d1\)"/.test(svg),
   'the export fills the shape path with its gradient, left to right');
await page.click('[data-lbox-grad="none"]');
await page.waitForTimeout(300);
ok(!('gradient' in (await item('d1'))), 'None drops the gradient');

console.log('case 4: a timeline turns; the fields survive the round trip; undo');
await page.evaluate(() => window.PS_SHELL.selectLayoutItems(['tl']));
await page.waitForTimeout(250);
// A timeline's position, opacity and turn are the Position tab of its panel.
await page.click('#ps-ltl-part [data-gp-tab="position"]');
await page.waitForTimeout(200);
await setNum('#ps-ctx-lturn-num', '10');
ok((await item('tl')).turn === 10 && await page.evaluate(sel => document.querySelector(sel + ' svg').style.transform, itemNode('tl')) === 'rotate(10deg)',
   'the timeline turns on the canvas');
svg = await exportSvg();
ok(/<g transform="rotate\(10 480 282\)">/.test(svg), 'and in the export');
await page.click('#ps-lundo');
await page.waitForTimeout(300);
ok(!('turn' in (await item('tl'))), 'Undo removes the turn');
const text = await page.evaluate(() => window.PS_SHELL.projectText());
await page.evaluate(t => window.PS_SHELL.openProjectText(t), text);
await page.waitForTimeout(600);
const back = await page.evaluate(() => {
    const c = window.PS_SHELL.chart();
    return { d1: c.items.find(i => i.id === 'd1'), b1: c.items.find(i => i.id === 'b1'), im: c.items.find(i => i.id === 'im') };
});
ok(back.d1.turn === 45 && back.im.turn === 90 && back.b1.gradient && back.b1.gradient.angle === 45,
   'turn and gradient come back from the project text');

ok(errors.length === 0, 'no page errors (' + errors.join(' | ') + ')');
await browser.close();
console.log('layout-transform-check: PASS');
