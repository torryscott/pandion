// The Layers list, hiding, locking, naming and opacity in Layouts (Oct
// 2026, from the Illustrations app): rows front to back, a row click
// selects, the eye hides (canvas, export, selection, accessible name),
// the lock makes an item pointer-inert with no handles and no nudge, the
// steps restack, a double-click renames (the arrow lists follow), the
// Opacity row, the .pand round trip and undo.
//
// Control: point PS_PAGE at a tree without the feature and case 1 fails at
// the missing Layers list (#ps-layout-layers).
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
    c.items.push({ id: 'b1', kind: 'box', text: 'Alpha', x: 60, y: 60, w: 150, h: 44, fill: '#ffffff', border: 'thin', corner: 4 });
    c.items.push({ id: 'b2', kind: 'box', text: 'Beta', x: 300, y: 60, w: 150, h: 44, fill: '#ffffff', border: 'thin', corner: 4 });
    c.items.push({ id: 't1', kind: 'text', text: 'Caption', x: 60, y: 200, fontSize: 14 });
    window.PS_SHELL.selectLayoutItems([]);
});
await page.waitForTimeout(300);
const items = () => page.evaluate(() => window.PS_SHELL.chart().items);
const itemNode = id => '.ps-litem[data-item-id="' + id + '"]';
const rowSel = id => '#ps-layout-layers .ps-llayer[data-layer-id="' + id + '"]';
const rows = () => page.evaluate(() => Array.from(document.querySelectorAll('#ps-layout-layers .ps-llayer'))
    .map(r => ({ id: r.getAttribute('data-layer-id'), name: r.querySelector('.ps-llayer-name').textContent,
                 sel: r.classList.contains('ps-llayer-sel'), hidden: r.classList.contains('ps-llayer-hidden'),
                 locked: r.classList.contains('ps-llayer-locked'),
                 upOff: r.querySelector('.ps-llayer-step').disabled })));
const exportSvg = async () => (await page.evaluate(() => window.PS_SHELL.exportSource('white'))).svg;
const optionLabel = id => page.evaluate(id => {
    const o = document.getElementById('ps-layout-item-' + window.PS_SHELL.chart().id.replace(/[^A-Za-z0-9_-]/g, '-') + '-' + id);
    return o ? o.getAttribute('aria-label') : null;
}, id);
const sel = () => page.evaluate(() => window.PS_SHELL.laySelectedIds());

console.log('case 1: the Layers list names every item front to back');
ok(await page.locator('#ps-layout-layers').count() === 1, 'the rail carries the Layers list (none = control red)');
let rs = await rows();
ok(rs.length === 3 && rs[0].id === 't1' && rs[1].id === 'b2' && rs[2].id === 'b1',
   'three rows, front to back: ' + rs.map(r => r.name).join(' / '));
ok(rs[0].name === 'Caption' && rs[1].name === 'Beta' && rs[2].name === 'Alpha' && rs[0].upOff && !rs[2].upOff,
   'rows are named by their words; the front row cannot step forward');

console.log('case 2: a row click selects; shift-click adds');
await page.click(rowSel('b1') + ' .ps-llayer-name');
await page.waitForTimeout(250);
ok((await sel()).join() === 'b1' && (await rows())[2].sel, 'clicking Alpha selects it and marks its row');
await page.click(rowSel('b2') + ' .ps-llayer-name', { modifiers: ['Shift'] });
await page.waitForTimeout(250);
ok((await sel()).sort().join() === 'b1,b2', 'shift-click adds Beta to the selection');

console.log('case 3: the eye hides an item everywhere, and shows it again');
await page.click(rowSel('b2') + ' .ps-llayer-eye');
await page.waitForTimeout(300);
let its = await items();
ok(its.find(i => i.id === 'b2').hidden === true, 'the item carries hidden: true');
ok(await page.locator(itemNode('b2')).count() === 0 && (await sel()).join() === 'b1',
   'the hidden item leaves the canvas and the selection');
let svg = await exportSvg();
ok(!/>Beta</.test(svg) && />Alpha</.test(svg), 'the export leaves it out');
ok(/^Box \(hidden\)/.test(await optionLabel('b2')), 'its accessible name says hidden (' + await optionLabel('b2') + ')');
rs = await rows();
ok(rs[1].hidden && rs[1].name === 'Beta', 'the row reads as hidden but keeps its place');
await page.click('#ps-lundo');
await page.waitForTimeout(300);
ok(!(await items()).find(i => i.id === 'b2').hidden && await page.locator(itemNode('b2')).count() === 1,
   'Undo shows it again');
await page.click(rowSel('b2') + ' .ps-llayer-eye');
await page.waitForTimeout(250);
await page.click(rowSel('b2') + ' .ps-llayer-eye');
await page.waitForTimeout(250);
ok(!(await items()).find(i => i.id === 'b2').hidden, 'the eye toggles back');

console.log('case 4: a locked item is pointer-inert, wears no handles, ignores the marquee and the nudge keys');
await page.click(rowSel('b1') + ' .ps-llayer-lock');
await page.waitForTimeout(300);
its = await items();
ok(its.find(i => i.id === 'b1').locked === true, 'the item carries locked: true');
let locked = await page.evaluate(sel => {
    const n = document.querySelector(sel);
    return { cls: n.classList.contains('ps-litem-locked'), pe: getComputedStyle(n).pointerEvents };
}, itemNode('b1'));
ok(locked.cls && locked.pe === 'none', 'its canvas node lets the pointer through');
await page.click(rowSel('b1') + ' .ps-llayer-name');
await page.waitForTimeout(250);
ok((await sel()).join() === 'b1' && await page.locator(itemNode('b1') + ' .ps-lhandle').count() === 0 &&
   await page.locator(itemNode('b1') + ' .ps-lbar').count() === 0,
   'selected from the list it shows no resize handle and no bar');
const x0 = (await items()).find(i => i.id === 'b1').x;
await page.focus('#ps-lviewport');
await page.keyboard.press('ArrowRight');
await page.waitForTimeout(200);
ok((await items()).find(i => i.id === 'b1').x === x0, 'an arrow key does not move it');
// A marquee over the locked box and the caption picks only the caption.
const cv = await page.evaluate(() => { const r = document.getElementById('ps-lcanvas').getBoundingClientRect(); return { x: r.left, y: r.top }; });
const z = await page.evaluate(() => { const c = document.getElementById('ps-lcanvas'); return c.getBoundingClientRect().width / c.offsetWidth; });
await page.mouse.move(cv.x + 20 * z, cv.y + 20 * z);
await page.mouse.down();
await page.mouse.move(cv.x + 120 * z, cv.y + 150 * z, { steps: 6 });
await page.mouse.move(cv.x + 240 * z, cv.y + 260 * z, { steps: 6 });
await page.mouse.up();
await page.waitForTimeout(300);
ok((await sel()).join() === 't1', 'a marquee over it and the caption picks only the caption (' + (await sel()).join() + ')');
await page.click(rowSel('b1') + ' .ps-llayer-lock');
await page.waitForTimeout(250);
await page.click(rowSel('b1') + ' .ps-llayer-name');
await page.waitForTimeout(200);
await page.focus('#ps-lviewport');
await page.keyboard.press('ArrowRight');
await page.waitForTimeout(200);
ok(!(await items()).find(i => i.id === 'b1').locked && (await items()).find(i => i.id === 'b1').x > x0,
   'unlocked, the arrow key moves it again');

console.log('case 5: the steps restack; a double-click renames and the arrow lists follow');
await page.click(rowSel('b1') + ' .ps-llayer-step');
await page.waitForTimeout(300);
its = await items();
ok(its[0].id === 'b2' && its[1].id === 'b1', 'the forward step puts Alpha over Beta (' + its.map(i => i.id).join(',') + ')');
await page.click(rowSel('b1') + ' .ps-llayer-step:last-child');
await page.waitForTimeout(300);
its = await items();
ok(its[0].id === 'b1', 'the backward step returns it');
await page.dblclick(rowSel('b1') + ' .ps-llayer-name');
await page.waitForTimeout(150);
ok(await page.locator(rowSel('b1') + ' input.ps-llayer-rename').count() === 1, 'double-click opens a name field');
await page.keyboard.type('Hub');
await page.keyboard.press('Enter');
await page.waitForTimeout(300);
its = await items();
ok(its.find(i => i.id === 'b1').name === 'Hub' && (await rows())[2].name === 'Hub', 'the name is stored and the row shows it');
ok(/named "Hub"/.test(await optionLabel('b1')), 'the accessible name carries it');
await page.evaluate(() => {
    const c = window.PS_SHELL.chart();
    c.items.push({ id: 'a1', kind: 'arrow', from: { id: 'b1' }, to: { id: 'b2' }, route: 'elbow', heads: 'end', width: 1.5, color: '#22364d', x: 0, y: 0 });
    window.PS_SHELL.selectLayoutItems(['a1']);
});
await page.waitForTimeout(300);
const fromOpts = await page.evaluate(() => Array.from(document.querySelectorAll('#ps-larrow-from option')).map(o => o.textContent));
ok(fromOpts.indexOf('Hub') !== -1 && fromOpts.indexOf('Alpha') === -1, 'the arrow\'s From list uses the name (' + fromOpts.join(' | ') + ')');

console.log('case 6: the Opacity row writes the item, the canvas and the export');
await page.click(rowSel('b2') + ' .ps-llayer-name');
await page.waitForTimeout(250);
ok(await page.evaluate(() => document.getElementById('ps-ctx-lop-num').value) === '100', 'the row reads 100 for a plain item');
await page.fill('#ps-ctx-lop-num', '40');
await page.dispatchEvent('#ps-ctx-lop-num', 'change');
await page.waitForTimeout(300);
its = await items();
ok(its.find(i => i.id === 'b2').opacity === 0.4, 'the item stores opacity 0.4');
ok(await page.evaluate(sel => document.querySelector(sel).style.opacity, itemNode('b2')) === '0.4', 'the canvas node is at 0.4');
svg = await exportSvg();
ok(/<g opacity="0\.4">/.test(svg) && />Beta</.test(svg), 'the export node carries opacity 0.4');
await page.fill('#ps-ctx-lop-num', '100');
await page.dispatchEvent('#ps-ctx-lop-num', 'change');
await page.waitForTimeout(300);
ok(!('opacity' in (await items()).find(i => i.id === 'b2')), 'back at 100 the key drops');

console.log('case 7: hidden, locked, name and opacity survive the project round trip');
await page.evaluate(() => {
    const c = window.PS_SHELL.chart();
    const b2 = c.items.find(i => i.id === 'b2'); b2.opacity = 0.6; b2.locked = true;
    c.items.find(i => i.id === 't1').hidden = true;
});
const text = await page.evaluate(() => window.PS_SHELL.projectText());
await page.evaluate(t => window.PS_SHELL.openProjectText(t), text);
await page.waitForTimeout(600);
const back = await page.evaluate(() => {
    const c = window.PS_SHELL.chart();
    return { b1: c.items.find(i => i.id === 'b1'), b2: c.items.find(i => i.id === 'b2'), t1: c.items.find(i => i.id === 't1') };
});
ok(back.b1.name === 'Hub' && back.b2.opacity === 0.6 && back.b2.locked === true && back.t1.hidden === true,
   'every field comes back');
rs = await rows();
ok(rs.length === 4 && rs.find(r => r.id === 't1').hidden && rs.find(r => r.id === 'b2').locked,
   'the reopened list shows the hidden and locked rows');

ok(errors.length === 0, 'no page errors (' + errors.join(' | ') + ')');
await browser.close();
console.log('layout-layers-check: PASS');
