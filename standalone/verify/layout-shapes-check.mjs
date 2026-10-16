// Shapes, arrows that attach to any item, and curved arrows in Layouts
// (Oct 2026, from the Illustrations app): the Shape entry on Add part and
// Insert, the Box rail's shape row, the outline on the canvas and in the
// export, the text inset, line shapes, arrows attaching to an image and a
// chart panel by the rail and by drag, the Curved route with its bend, a
// curved same-side loop, the .pand round trip, undo, accessible names.
//
// Control: point PS_PAGE at a tree without the feature and case 1 fails at
// the missing Shape entry (no [data-lbox-shape] buttons, no part-shape).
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
});
const items = () => page.evaluate(() => window.PS_SHELL.chart().items);
const itemNode = id => '.ps-litem[data-item-id="' + id + '"]';
const exportSvg = async () => (await page.evaluate(() => window.PS_SHELL.exportSource('white'))).svg;
const center = async (selector) => page.evaluate(sel => {
    const r = document.querySelector(sel).getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}, selector);
const arrowPts = id => page.evaluate(sel => {
    const p = document.querySelector(sel + ' path:not(.ps-larrow-hit):not(.ps-larrow-halo)');
    if (!p) return null;
    return p.getAttribute('d').split(/[ML]/).filter(Boolean).map(t => {
        const [x, y] = t.trim().split(/\s+/).map(Number); return { x, y };
    });
}, itemNode(id));
const aria = re => page.evaluate(src => Array.from(
    document.querySelectorAll('#ps-layout-options [role="option"]'))
    .map(o => o.getAttribute('aria-label')).find(l => new RegExp(src).test(l)) || null, re.source);

console.log('case 1: Add part offers Shape; it adds an ellipse and the rail shows the shape row');
await page.click('#ps-laddpart');
await page.waitForTimeout(150);
const menu = await page.evaluate(() => Array.from(
    document.querySelectorAll('#ps-contextmenu button')).map(b => b.textContent.trim()));
ok(menu[0] === 'Box' && menu[1] === 'Arrow' && menu[2] === 'Shape' && /^Templates/.test(menu[menu.length - 1]),
   'the menu reads Box, Arrow, Shape ... Templates (no Shape = control red; ' + menu.join(', ') + ')');
await page.click('#ps-contextmenu button[data-context-action="part-shape"]');
await page.waitForTimeout(350);
let its = await items();
ok(its.length === 1 && its[0].kind === 'box' && its[0].shape === 'ellipse' && its[0].w === 150 &&
   its[0].h === 90 && its[0].text === '',
   'Shape adds a 150 x 90 ellipse box with no text');
const sh = its[0].id;
let rail = await page.evaluate(() => ({
    title: document.getElementById('ps-layout-selection-title').textContent,
    box: document.getElementById('ps-layout-box-section').style.display,
    shapes: document.querySelectorAll('#ps-lbox-shapes button[data-lbox-shape]').length,
    pressed: (document.querySelector('#ps-lbox-shapes button[aria-pressed="true"]') || {}).getAttribute('data-lbox-shape'),
    corner: document.getElementById('ps-lbox-corner-row').style.display,
    icons: document.querySelectorAll('#ps-lbox-shapes button svg path').length }));
ok(rail.title === 'Ellipse' && rail.box === '' && rail.shapes === 19 && rail.pressed === 'ellipse' &&
   rail.corner === 'none' && rail.icons >= 19,
   'the rail titles it Ellipse, lists 19 shapes with icons, ellipse pressed, the Corner row hidden');
ok(/^Ellipse shape, "",/.test(await aria(/^Ellipse shape/)) || await aria(/^Ellipse shape/) !== null,
   'the accessible name calls it an Ellipse shape');

console.log('case 2: the outline draws on the canvas and in the export; a plain box keeps its rect');
let canvas = await page.evaluate(sel => {
    const b = document.querySelector(sel + ' .ps-lbox'), cs = getComputedStyle(b);
    const p = b.querySelector('svg.ps-lshape path');
    return { bg: cs.backgroundColor, bw: cs.borderTopWidth, pad: cs.paddingLeft,
             d: p && p.getAttribute('d'), fill: p && p.getAttribute('fill'),
             stroke: p && p.getAttribute('stroke'), sw: p && p.getAttribute('stroke-width') };
}, itemNode(sh));
ok(canvas.bg === 'rgba(0, 0, 0, 0)' && canvas.bw === '0px' && /^M0\.5 45 A74\.5 44\.5 0 1 0/.test(canvas.d) &&
   canvas.fill === '#ffffff' && canvas.stroke === '#22364d' && canvas.sw === '1' && canvas.pad === '26.5px',
   'the canvas draws the ellipse as a path half a stroke in, over a transparent, borderless, inset box (' + JSON.stringify(canvas) + ')');
let svg = await exportSvg();
ok(/<path class="ps-lshape-path" d="M[\d.]+ [\d.]+ A74\.5 44\.5 0 1 0 [^"]+" fill="#ffffff" stroke="#22364d" stroke-width="1"/.test(svg),
   'the export draws the same ellipse path');
ok(!/<text/.test(svg.replace(/<desc[\s\S]*?<\/desc>/, '')) || !/>Box</.test(svg),
   'no "Box" text is invented for an empty shape');
await page.click('#ps-lbox-shapes button[data-lbox-shape="star"]');
await page.waitForTimeout(250);
its = await items();
ok(its[0].shape === 'star', 'a shape button changes the shape (star)');
svg = await exportSvg();
const starD = (svg.match(/<path class="ps-lshape-path" d="([^"]+)"/) || [])[1] || '';
ok(starD.split(' L').length === 10 && /Z$/.test(starD), 'the star is a closed ten-point polygon');
await page.click('#ps-lbox-shapes button[data-lbox-shape="rect"]');
await page.waitForTimeout(250);
its = await items();
rail = await page.evaluate(() => ({
    corner: document.getElementById('ps-lbox-corner-row').style.display,
    title: document.getElementById('ps-layout-selection-title').textContent }));
svg = await exportSvg();
ok(!('shape' in its[0]) && rail.corner === '' && rail.title === 'Box' &&
   /<rect[^>]*rx="3\.5"[^>]*fill="#ffffff"/.test(svg),
   'Rectangle returns it to a plain box: the shape field drops, the Corner row returns, the export draws a rect');

console.log('case 3: text in a shape wraps inside its inset; a line shape always strokes');
await page.evaluate(id => {
    const c = window.PS_SHELL.chart();
    const it = c.items.find(i => i.id === id);
    it.shape = 'diamond'; it.text = 'Decision'; it.w = 200; it.h = 120;
    window.PS_SHELL.selectLayoutItems([id]);
}, sh);
await page.waitForTimeout(250);
canvas = await page.evaluate(sel => {
    const b = document.querySelector(sel + ' .ps-lbox');
    return { pad: getComputedStyle(b).paddingLeft, text: b.querySelector('span').textContent };
}, itemNode(sh));
ok(canvas.pad === '48px' && canvas.text === 'Decision',
   'a diamond insets its text by 0.24 of its width (48 px of 200)');
svg = await exportSvg();
ok(/<text[^>]*text-anchor="middle"[^>]*>(<tspan[^>]*>)?Decision/.test(svg), 'the export carries the text');
await page.evaluate(id => {
    const c = window.PS_SHELL.chart();
    const it = c.items.find(i => i.id === id);
    it.shape = 'brace'; it.text = ''; it.border = 'none'; it.w = 24; it.h = 120;
    window.PS_SHELL.selectLayoutItems([id]);
}, sh);
await page.waitForTimeout(250);
svg = await exportSvg();
ok(/<path class="ps-lshape-path" d="M[^"]+" fill="none" stroke="#22364d" stroke-width="1" stroke-linejoin="round" stroke-linecap="round"/.test(svg),
   'a brace with its border off still strokes 1 px, unfilled, round-capped');
await page.evaluate(id => {
    const c = window.PS_SHELL.chart();
    const it = c.items.find(i => i.id === id);
    it.shape = 'ellipse'; it.border = 'thin'; it.w = 150; it.h = 90; it.text = 'Start';
    window.PS_SHELL.selectLayoutItems([id]);
}, sh);
await page.waitForTimeout(200);

console.log('case 4: an arrow attaches to an image by the rail and to the shape by drag');
const png = await page.evaluate(() => {
    const cv = document.createElement('canvas'); cv.width = 200; cv.height = 150;
    cv.getContext('2d').fillRect(0, 0, 200, 150);
    return cv.toDataURL('image/png');
});
await page.evaluate(src => {
    const c = window.PS_SHELL.chart();
    c.items.push({ id: 'img', kind: 'image', src, natW: 200, natH: 150, x: 420, y: 60, w: 200, h: 150 });
    window.PS_SHELL.selectLayoutItems(['img']);
}, png);
await page.waitForTimeout(250);
await page.click('#ps-laddpart');
await page.waitForTimeout(150);
await page.click('#ps-contextmenu button[data-context-action="part-arrow"]');
await page.waitForTimeout(350);
its = await items();
let arrow = its.find(i => i.kind === 'arrow');
ok(arrow && arrow.from && arrow.from.id === 'img' && !arrow.to,
   'with the image selected the new arrow starts attached to it');
const options = await page.evaluate(() => Array.from(document.querySelectorAll('#ps-larrow-to option'))
    .map(o => o.value + ':' + o.textContent));
ok(options.indexOf('img:Image') !== -1 && options.indexOf(sh + ':Start') !== -1,
   'the To select lists the image and the shape by name (' + options.join(' | ') + ')');
let tipFrom = await aria(/^Arrow/);
ok(/from "Image" to a free end/.test(tipFrom), 'the arrow\'s name says it runs from "Image" (' + tipFrom + ')');
// Move the shape below the image and drag the free end onto it.
await page.evaluate(id => {
    const c = window.PS_SHELL.chart();
    const it = c.items.find(i => i.id === id);
    it.x = 440; it.y = 320;
    window.PS_SHELL.selectLayoutItems([c.items.find(i => i.kind === 'arrow').id]);
}, sh);
await page.waitForTimeout(250);
const hb = await center('[data-role="lay-arrow-end"][data-end="b"]');
const shc = await center(itemNode(sh));
await page.mouse.move(hb.x, hb.y);
await page.mouse.down();
await page.mouse.move(hb.x + 20, hb.y + 10, { steps: 4 });
await page.mouse.move(shc.x, shc.y, { steps: 8 });
await page.waitForTimeout(80);
const lit = await page.evaluate(() => document.querySelectorAll('.ps-litem-droptarget').length);
await page.mouse.up();
await page.waitForTimeout(350);
its = await items();
arrow = its.find(i => i.kind === 'arrow');
ok(lit === 1 && arrow.to && arrow.to.id === sh,
   'the shape lit up as the drop target and the end attached to it');
ok(/from "Image" to "Start"/.test(await aria(/^Arrow/)), 'the arrow now runs from "Image" to "Start"');
// The image moves; the attached end follows.
const beforeA = (await arrowPts(arrow.id))[0];
await page.evaluate(() => {
    const c = window.PS_SHELL.chart();
    const im = c.items.find(i => i.id === 'img');
    im.x = 300;
    window.PS_SHELL.selectLayoutItems([im.id]);
});
await page.waitForTimeout(250);
const afterA = (await arrowPts(arrow.id))[0];
const afterItem = (await items()).find(i => i.kind === 'arrow');
ok(afterItem.from.id === 'img' && Math.abs((afterItem.x + afterA.x) - (arrow.x + beforeA.x)) > 50,
   'moving the image carries the attached end with it');

console.log('case 5: the Curved route, its bend with a free end, and a curved same-side loop');
await page.evaluate(id => window.PS_SHELL.selectLayoutItems([id]), arrow.id);
await page.waitForTimeout(200);
await page.click('[data-larrow-route="curved"]');
await page.waitForTimeout(300);
its = await items();
arrow = its.find(i => i.kind === 'arrow');
let pts = await arrowPts(arrow.id);
let bendRow = await page.evaluate(() => document.getElementById('ps-larrow-bend-row').style.display);
ok(arrow.route === 'curved' && pts.length > 20 && bendRow === 'none',
   'Curved stores the route, draws ' + pts.length + ' samples, and hides Bend while both ends are attached');
// The end on the image leaves square to its side: the first samples run
// along the side's normal.
const a0 = pts[0], a1 = pts[1], aSide = arrow.from && arrow.from.side;
const dxA = a1.x - a0.x, dyA = a1.y - a0.y;
ok(Math.abs(dyA) < Math.abs(dxA) * 0.2 || Math.abs(dxA) < Math.abs(dyA) * 0.2,
   'the curve leaves the image square to its side (first step ' + dxA.toFixed(1) + ', ' + dyA.toFixed(1) + ')');
svg = await exportSvg();
ok((svg.match(/<path d="M[^"]+"/g) || []).some(d => d.split(' L').length > 20),
   'the export draws the sampled curve');
// Free the To end: Bend appears and bows the curve.
await page.selectOption('#ps-larrow-to', '');
await page.waitForTimeout(300);
bendRow = await page.evaluate(() => document.getElementById('ps-larrow-bend-row').style.display);
ok(bendRow === '', 'Bend shows once an end is free');
pts = await arrowPts(arrow.id);
const chordMid = { x: (pts[0].x + pts[pts.length - 1].x) / 2, y: (pts[0].y + pts[pts.length - 1].y) / 2 };
const mid0 = pts[Math.floor(pts.length / 2)];
const bow0 = Math.hypot(mid0.x - chordMid.x, mid0.y - chordMid.y);
await page.fill('#ps-larrow-bend-num', '0.8');
await page.dispatchEvent('#ps-larrow-bend-num', 'change');
await page.waitForTimeout(300);
its = await items();
arrow = its.find(i => i.kind === 'arrow');
pts = await arrowPts(arrow.id);
const mid1 = pts[Math.floor(pts.length / 2)];
const bow1 = Math.hypot(mid1.x - chordMid.x, mid1.y - chordMid.y);
ok(arrow.bend === 0.8 && bow1 > bow0 + 10,
   'a larger bend bows the curve further from its chord (' + bow0.toFixed(1) + ' -> ' + bow1.toFixed(1) + ')');
await page.evaluate(() => {
    const c = window.PS_SHELL.chart();
    c.items.push({ id: 'b1', kind: 'box', text: 'A', x: 60, y: 500, w: 120, h: 44, fill: '#ffffff', border: 'thin', corner: 4 });
    c.items.push({ id: 'b2', kind: 'box', text: 'B', x: 60, y: 600, w: 120, h: 44, fill: '#ffffff', border: 'thin', corner: 4 });
    c.items.push({ id: 'loop', kind: 'arrow', from: { id: 'b1', side: 'r' }, to: { id: 'b2', side: 'r' },
                   route: 'curved', heads: 'end', width: 1.5, color: '#22364d', label: 'feedback', x: 0, y: 0 });
    window.PS_SHELL.selectLayoutItems(['loop']);
});
await page.waitForTimeout(300);
pts = await arrowPts('loop');
const loopItem = (await items()).find(i => i.id === 'loop');
const loopMid = pts[Math.floor(pts.length / 2)];
ok(loopItem.x + loopMid.x > 180 + 20, 'a curved loop between two right sides bows out past the boxes (mid x ' +
   (loopItem.x + loopMid.x).toFixed(0) + ')');
const loopLabel = await page.evaluate(sel => {
    const t = document.querySelector(sel + ' text'); return t && { x: +t.getAttribute('x'), text: t.textContent };
}, itemNode('loop'));
ok(loopLabel && loopLabel.text === 'feedback' && loopLabel.x > loopMid.x,
   'the label rides the outside of the loop');

console.log('case 6: the project round trip, undo, Insert > Shape, and a PDF');
const text = await page.evaluate(() => window.PS_SHELL.projectText());
await page.evaluate(t => window.PS_SHELL.openProjectText(t), text);
await page.waitForTimeout(600);
const back = await page.evaluate(() => {
    const c = window.PS_SHELL.chart();
    return { shape: c.items.find(i => i.id === 'b1') ? c.items.find(i => i.kind === 'box' && i.shape === 'ellipse') : null,
             loop: c.items.find(i => i.id === 'loop'),
             curved: c.items.find(i => i.kind === 'arrow' && i.bend === 0.8) };
});
ok(back.shape && back.loop && back.loop.route === 'curved' && back.curved && back.curved.route === 'curved',
   'shapes, curved routes and bends survive save and open');
await page.evaluate(id => window.PS_SHELL.selectLayoutItems([id]), sh);
await page.waitForTimeout(200);
await page.click('#ps-lbox-shapes button[data-lbox-shape="hexagon"]');
await page.waitForTimeout(250);
ok((await items()).find(i => i.id === sh).shape === 'hexagon', 'Hexagon applies');
await page.click('#ps-lundo');
await page.waitForTimeout(300);
ok((await items()).find(i => i.id === sh).shape === 'ellipse', 'Undo returns the ellipse (one step)');
await page.evaluate(() => window.PS_SHELL.runCommand('insert-shape'));
await page.waitForTimeout(300);
its = await items();
ok(its.filter(i => i.kind === 'box' && i.shape === 'ellipse').length === 2, 'Insert > Shape adds another ellipse');
const pdf = await page.evaluate(async () => {
    const blob = await window.PS_SHELL.exportBlob('pdf', 300, 'white');
    const buf = new Uint8Array(await blob.arrayBuffer());
    return { size: buf.length, head: String.fromCharCode.apply(null, buf.slice(0, 5)) };
});
ok(pdf.head === '%PDF-' && pdf.size > 4000, 'the page exports as a PDF (' + pdf.size + ' bytes)');

ok(errors.length === 0, 'no page errors (' + errors.join(' | ') + ')');
await browser.close();
console.log('layout-shapes-check: PASS');
