// Drawn paths in Layouts (Oct 2026, from the Illustrations app): the pen
// (click points, click the first again to close, double-click or Enter to
// finish a line, Escape keeps two or more points), the pencil (drag, let
// go; the trail simplifies and smooths, meeting ends close it), node
// reshaping (drag a node, Alt-click removes, double-click the line adds),
// the Drawing rail (curve, closed, line, width, heads, fill) and the five
// brushes drawn in place of the stroke, on the canvas and in the file.
//
// Control: point PS_PAGE at a tree without the feature and case 1 fails at
// the missing Pen entry of the Add part menu.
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
const near = (a, b, tol = 1.5) => Math.abs(Number(a) - Number(b)) <= tol;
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
    // Snapping off, so clicks land where they are made.
    const snap = document.getElementById('ps-lsnap');
    if (snap && snap.getAttribute('aria-pressed') === 'true') snap.click();
    await s(200);
});
const items = () => page.evaluate(() => window.PS_SHELL.chart().items);
const sel = () => page.evaluate(() => window.PS_SHELL.laySelectedIds());
const itemNode = id => '.ps-litem[data-item-id="' + id + '"]';
const exportSvg = async () => (await page.evaluate(() => window.PS_SHELL.exportSource('white'))).svg;
// Canvas coordinates (page px) to screen.
const toScreen = (x, y) => page.evaluate(([x, y]) => {
    const c = document.getElementById('ps-lcanvas'), r = c.getBoundingClientRect();
    const z = r.width / c.offsetWidth;
    return { x: r.left + x * z, y: r.top + y * z };
}, [x, y]);
const clickAt = async (x, y, opts) => { const p = await toScreen(x, y); await page.mouse.click(p.x, p.y, opts); };

console.log('case 1: the pen places points and closes on its first point');
await page.click('#ps-laddpart');
await page.waitForTimeout(150);
const menu = await page.evaluate(() => Array.from(document.querySelectorAll('#ps-contextmenu button')).map(b => b.textContent.trim()));
ok(menu.some(m => /^Pen/.test(m)) && menu.some(m => /^Pencil/.test(m)), 'Add part offers Pen and Pencil (none = control red)');
await page.click('#ps-contextmenu button[data-context-action="part-pen"]');
await page.waitForTimeout(250);
ok(await page.evaluate(() => document.getElementById('ps-lcanvas').classList.contains('ps-ldraw-on')), 'the canvas is in drawing mode');
await clickAt(100, 100); await page.waitForTimeout(80);
await clickAt(300, 120); await page.waitForTimeout(80);
await clickAt(220, 260); await page.waitForTimeout(80);
let preview = await page.evaluate(() => {
    const p = document.querySelector('#ps-ldraw-preview');
    return p ? { dots: p.querySelectorAll('circle').length, line: !!p.querySelector('path') } : null;
});
ok(preview && preview.dots === 3 && preview.line, 'the preview shows three nodes joined by a dashed line');
await clickAt(101, 101); await page.waitForTimeout(350);
let its = await items();
let shape = its.find(i => i.kind === 'path');
ok(its.length === 1 && shape && shape.closed === true && shape.points.length === 3 && shape.fill === '#eef4fc' && !shape.smooth,
   'clicking back on the first point closes a filled three-point shape');
ok(near(shape.x, 100) && near(shape.y, 100) && near(shape.w, 200) && near(shape.h, 160) &&
   shape.points[0][0] === 0 && shape.points[0][1] === 0 && near(shape.points[1][0], 1, 0.001),
   'its box hugs the points, which are fractions of it (' + JSON.stringify({ x: shape.x, y: shape.y, w: shape.w, h: shape.h }) + ')');
ok((await sel()).join() === shape.id && !(await page.evaluate(() => document.getElementById('ps-lcanvas').classList.contains('ps-ldraw-on'))),
   'the shape is selected and drawing mode is over');
let svg = await exportSvg();
ok(/<path class="ps-lpath-line" d="M100 100 L300 120 L220 260 Z" fill="#eef4fc" stroke="#22364d" stroke-width="1.5"/.test(svg),
   'the export draws the closed shape with its fill and stroke');
const railShown = await page.evaluate(() => ({
    sec: document.getElementById('ps-layout-path-section').style.display,
    closed: (document.querySelector('[data-lpath-closed][aria-pressed="true"]') || {}).textContent,
    fill: document.getElementById('ps-lpath-fill-row').style.display,
    heads: document.getElementById('ps-lpath-heads-row').style.display }));
ok(railShown.sec === '' && railShown.closed === 'Closed' && railShown.fill === '' && railShown.heads === 'none',
   'the Drawing section reads Closed, with Fill shown and Heads hidden');

console.log('case 2: the pen finishes a line on Enter; Escape keeps a line with two points');
await page.evaluate(() => window.PS_SHELL.runCommand('insert-pen'));
await page.waitForTimeout(200);
await clickAt(400, 300); await page.waitForTimeout(80);
await clickAt(500, 340); await page.waitForTimeout(80);
await clickAt(600, 300); await page.waitForTimeout(80);
await page.keyboard.press('Enter');
await page.waitForTimeout(350);
its = await items();
const line = its.find(i => i.kind === 'path' && !i.closed);
ok(its.length === 2 && line && line.points.length === 3 && line.fill === 'none',
   'Enter finishes an open, unfilled three-point line');
await page.evaluate(() => window.PS_SHELL.runCommand('insert-pen'));
await page.waitForTimeout(200);
await clickAt(400, 420); await page.waitForTimeout(80);
await page.keyboard.press('Escape');
await page.waitForTimeout(300);
ok((await items()).length === 2, 'Escape with one point draws nothing');
await page.evaluate((id) => window.PS_SHELL.selectLayoutItems([id]), line.id);
await page.waitForTimeout(200);
await page.click('[data-lpath-heads="end"]');
await page.waitForTimeout(250);
svg = await exportSvg();
ok((svg.match(/<polygon points="[^"]+" fill="#22364d"/g) || []).length === 1, 'an end head draws a triangle on the line');

console.log('case 3: the pencil records a drag, simplifies it, smooths it, and closes meeting ends');
await page.evaluate(() => window.PS_SHELL.runCommand('insert-pencil'));
await page.waitForTimeout(200);
let p0 = await toScreen(700, 100);
await page.mouse.move(p0.x, p0.y);
await page.mouse.down();
for (let t = 1; t <= 40; t++) {
    const a = t / 40 * Math.PI * 2;
    const q = await toScreen(700 + Math.sin(a) * 80, 160 - Math.cos(a) * 60);
    await page.mouse.move(q.x, q.y);
}
await page.mouse.up();
await page.waitForTimeout(400);
its = await items();
const loop = its.find(i => i.kind === 'path' && i.smooth);
ok(loop && loop.closed === true && loop.points.length >= 6 && loop.points.length < 40 && loop.fill === '#eef4fc',
   'a drawn ring becomes a closed, smoothed, simplified shape (' + (loop && loop.points.length) + ' nodes from 40 samples)');
svg = await exportSvg();
ok(/<path class="ps-lpath-line" d="M[^"]* C[^"]* Z"/.test(svg), 'the export draws it as cubic curves');
await page.evaluate(() => window.PS_SHELL.runCommand('insert-pencil'));
await page.waitForTimeout(200);
p0 = await toScreen(700, 400);
await page.mouse.move(p0.x, p0.y);
await page.mouse.down();
for (let t = 1; t <= 20; t++) { const q = await toScreen(700 + t * 6, 400 + Math.sin(t / 3) * 20); await page.mouse.move(q.x, q.y); }
await page.mouse.up();
await page.waitForTimeout(400);
its = await items();
const wave = its.filter(i => i.kind === 'path' && i.smooth).find(i => !i.closed);
ok(wave && wave.points.length >= 3 && wave.points.length <= 12, 'an open stroke stays open and simplifies (' + (wave && wave.points.length) + ' nodes)');

console.log('case 4: nodes drag, go and come; the corner handle scales the drawing');
await page.evaluate((id) => window.PS_SHELL.selectLayoutItems([id]), shape.id);
await page.waitForTimeout(250);
ok(await page.locator(itemNode(shape.id) + ' [data-role="lay-path-node"]').count() === 3, 'the selected shape shows a handle per node');
const h2 = await page.evaluate(sel => { const r = document.querySelector(sel + ' [data-role="lay-path-node"][data-idx="2"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, itemNode(shape.id));
await page.mouse.move(h2.x, h2.y);
await page.mouse.down();
await page.mouse.move(h2.x + 10, h2.y + 10, { steps: 3 });
const target = await toScreen(100, 300);
await page.mouse.move(target.x, target.y, { steps: 6 });
await page.mouse.up();
await page.waitForTimeout(350);
its = await items();
shape = its.find(i => i.id === shape.id);
ok(near(shape.h, 200) && near(shape.y, 100) && near(shape.x, 100) && near(shape.points[2][1], 1, 0.01) && near(shape.points[2][0], 0, 0.01),
   'dragging the third node down and left refits the box around it (' + JSON.stringify({ x: shape.x, y: shape.y, w: shape.w, h: shape.h }) + ')');
const mid = await toScreen(200, 110);
await page.mouse.dblclick(mid.x, mid.y);
await page.waitForTimeout(350);
shape = (await items()).find(i => i.id === shape.id);
ok(shape.points.length === 4, 'a double-click on the line adds a node there');
const h1 = await page.evaluate(sel => { const r = document.querySelector(sel + ' [data-role="lay-path-node"][data-idx="1"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, itemNode(shape.id));
// mouse.click takes no modifiers; the key is held around the click.
await page.keyboard.down('Alt');
await page.mouse.click(h1.x, h1.y);
await page.keyboard.up('Alt');
await page.waitForTimeout(350);
shape = (await items()).find(i => i.id === shape.id);
ok(shape.points.length === 3, 'Alt-click removes it again');
await page.evaluate((id) => { const c = window.PS_SHELL.chart(); const it = c.items.find(i => i.id === id); it.w = 400; it.h = 400; window.PS_SHELL.selectLayoutItems([id]); }, shape.id);
await page.waitForTimeout(250);
svg = await exportSvg();
ok(/<path class="ps-lpath-line" d="M100 100 L500 1[0-9]{2}(?:\.\d+)? L100 500 Z"/.test(svg), 'a scaled box scales the drawing with it');

console.log('case 5: the brushes draw marks in place of the stroke');
await page.evaluate((id) => window.PS_SHELL.selectLayoutItems([id]), wave.id);
await page.waitForTimeout(200);
const brushCounts = {};
for (const b of ['membrane', 'dna', 'actin', 'microtubule', 'beads']) {
    await page.click('[data-lpath-brush="' + b + '"]');
    await page.waitForTimeout(300);
    svg = await exportSvg();
    const marks = (svg.match(/data-brush="/g) || []).length;
    const lineStroke = /<path class="ps-lpath-line"[^>]*stroke="none"/.test(svg);
    brushCounts[b] = marks;
    ok(marks >= 1 && lineStroke, b + ' draws ' + marks + ' mark path(s) and silences the stroke');
}
ok(brushCounts.dna >= 5 && brushCounts.membrane === 2 && brushCounts.beads === 1,
   'the DNA brush has strands and rungs, the membrane heads and tails, beads one path');
const railBrush = await page.evaluate(() => ({ rows: document.getElementById('ps-lpath-brush-rows').style.display,
    line: document.getElementById('ps-lpath-line-rows').style.display,
    second: document.getElementById('ps-lpath-brushcolor2').style.display }));
ok(railBrush.rows === '' && railBrush.line === 'none' && railBrush.second === 'none', 'the rail shows the brush rows (beads has no second color)');
await page.click('[data-lpath-brush="none"]');
await page.waitForTimeout(250);
svg = await exportSvg();
ok(!/data-brush=/.test(svg) && /<path class="ps-lpath-line"[^>]*stroke="#22364d"/.test(svg), 'None brings the stroke back');
await page.click('#ps-lundo');
await page.waitForTimeout(300);
ok((await items()).find(i => i.id === wave.id).brush === 'beads', 'Undo returns the last brush');
const text = await page.evaluate(() => window.PS_SHELL.projectText());
await page.evaluate(t => window.PS_SHELL.openProjectText(t), text);
await page.waitForTimeout(600);
const back = await page.evaluate(() => window.PS_SHELL.chart().items.filter(i => i.kind === 'path').map(i => ({ n: i.points.length, closed: !!i.closed, brush: i.brush || null })));
ok(back.length === 4 && back.some(b => b.brush === 'beads') && back.filter(b => b.closed).length === 2, 'the drawings survive the project text');
const names = await page.evaluate(() => Array.from(document.querySelectorAll('#ps-layout-options [role="option"]')).map(o => o.getAttribute('aria-label')).filter(l => /^Drawn/.test(l)));
ok(names.length === 4 && names.some(n => /^Drawn shape, 3 nodes/.test(n)) && names.some(n => /beads brush/.test(n)), 'the drawings are named by kind, node count and brush');

ok(errors.length === 0, 'no page errors (' + errors.join(' | ') + ')');
await browser.close();
console.log('layout-path-check: PASS');
