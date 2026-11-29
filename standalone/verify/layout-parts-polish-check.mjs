// Figure parts, slice three (Sep 29 2026, Torry's review of slice two):
// the parts follow the chart's click-to-edit habit. A phase band opens a
// real color picker when clicked on the canvas or from its rail chip; a
// tick click lands in its rail row; the timeline's line and ticks have
// widths (all ticks, or one tick on its own) and a tick length; and every
// swatch row (box fill, box border, arrow, timeline) has a custom-color
// chip that opens the same picker. Control: a tree without the feature
// has no custom chip, so case 1 fails at once.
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
});
// The timeline's panel is the charts' panel (Nov 2026): tabs, a row of
// buttons, and the one strip of the button that is pressed. This opens a
// tab and a button the way a person does, by clicking them.
async function gp(tab, chip) {
    if (tab) {
        const t = page.locator('#ps-ltl-part [data-gp-tab="' + tab + '"]');
        if (await t.count() && await t.getAttribute('aria-selected') !== 'true') await t.click();
    }
    if (chip) {
        const c = page.locator('#ps-ltl-part [data-gp-chip="' + chip + '"]');
        if (await c.getAttribute('aria-pressed') !== 'true') await c.click();
    }
    await page.waitForTimeout(80);
}
const items = () => page.evaluate(() => window.PS_SHELL.chart().items);
const itemNode = id => '.ps-litem[data-item-id="' + id + '"]';
const popState = () => page.evaluate(() => {
    const p = document.getElementById('ps-lcolorpop');
    return { open: !!p && p.style.display === 'block',
             hex: p ? p.querySelector('.ps-lcp-hex').value : null,
             focused: document.activeElement && document.activeElement.className };
});
// The picker of a timeline's color stands in the side panel, under the
// strip of its Fill or Color button, for as long as that button is pressed
// (the charts' way); the card above is what the other figure parts open.
const dockState = () => page.evaluate(() => {
    const p = document.querySelector('.ps-cc-dock .ps-lcp');
    const open = !!p && p.getClientRects().length > 0;
    return { open, hex: open ? p.querySelector('.ps-lcp-hex').value : null,
             focused: document.activeElement && document.activeElement.className };
});
async function typeHex(hex, scope) {
    const sel = (scope || '#ps-lcolorpop') + ' .ps-lcp-hex';
    await page.fill(sel, hex);
    await page.dispatchEvent(sel, 'change');
    await page.waitForTimeout(250);
}

console.log('case 1: a click on a phase band opens the band, on Fill, with the picker under it');
ok(await page.locator('#ps-ltl-part').count() === 1 && await page.locator('#ps-lbox-fillcustom').count() === 1,
   'the rail has the timeline\'s panel and the custom-color chips (none = control red)');
await page.evaluate(() => window.PS_SHELL.runCommand('insert-timeline'));
await page.waitForTimeout(400);
await gp('timeline', 'add');
await page.click('#ps-ltl-add-band');
await page.waitForSelector('[data-role="lay-band"]');
await page.waitForTimeout(250);
const tl = (await items())[0];
const band = await page.evaluate(sel => {
    const r = document.querySelector(sel + ' [data-role="lay-band"]').getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}, itemNode(tl.id));
// The panel shows one part at a time (Nov 2026): a click on a band opens
// the band on its Band tab, Fill pressed, and the picker stands under the
// strip without a further click. No card opens over the page.
await page.evaluate(id => window.PS_SHELL.selectTimelinePart(id, null), tl.id);
await page.waitForTimeout(200);
await page.mouse.click(band.x, band.y);
await page.waitForTimeout(400);
let pop = await popState();
ok(!pop.open && await page.evaluate(() => { const p = window.PS_SHELL.timelinePart(), v = window.PS_SHELL.timelinePanel();
       return !!p && p.kind === 'band' && p.idx === 0 && v.tab === 'band' && v.chip === 'fill'; }),
   'a click on the band opens the band in the side panel on Fill, and no card over the page');
pop = await dockState();
ok(pop.open && pop.hex === '#e8f0fb', 'the picker stands under the strip on the band\'s color');
await page.click('#ps-ltl-cc-cur');
await page.waitForTimeout(200);
pop = await dockState();
ok(pop.open && pop.focused === 'ps-lcp-hex' && !(await popState()).open,
   'the chip that shows the color sends the keyboard to the picker\'s hex field');
await typeHex('#ffcc00', '#ps-ltl-cc-dock');
let st = await page.evaluate(sel => {
    const it = window.PS_SHELL.chart().items[0];
    return { fill: it.bands[0].fill,
             canvas: document.querySelector(sel + ' [data-role="lay-band"]').getAttribute('fill'),
             chip: document.getElementById('ps-ltl-cc-cur').style.background,
             depth: window.PS_SHELL.layoutHistoryDepth() };
}, itemNode(tl.id));
ok(st.fill === '#ffcc00' && st.canvas === '#ffcc00' && st.chip === 'rgb(255, 204, 0)',
   'a typed hex recolors the band on the canvas and its rail chip');
const depth0 = st.depth;
const sv = await page.evaluate(() => {
    const r = document.querySelector('#ps-ltl-cc-dock .ps-lcp-sv').getBoundingClientRect();
    return { x: r.left + r.width * 0.2, y: r.top + r.height * 0.3,
             x2: r.left + r.width * 0.9, y2: r.top + r.height * 0.1 };
});
await page.mouse.move(sv.x, sv.y);
await page.mouse.down();
await page.mouse.move(sv.x2, sv.y2, { steps: 5 });
await page.mouse.up();
await page.waitForTimeout(300);
st = await page.evaluate(() => ({ fill: window.PS_SHELL.chart().items[0].bands[0].fill,
                                  depth: window.PS_SHELL.layoutHistoryDepth() }));
ok(st.fill !== '#ffcc00' && /^#[0-9a-f]{6}$/.test(st.fill) && st.depth === depth0,
   'dragging the square recolors live and folds into the same undo step (' + st.fill + ')');
await gp('band', 'between');
pop = await dockState();
ok(!pop.open, 'a button that is not a color takes the picker away');
await gp('band', 'fill');
ok((await dockState()).open, 'and Fill brings it back');
await page.click('#ps-lundo');
await page.waitForTimeout(300);
st = await page.evaluate(() => window.PS_SHELL.chart().items[0].bands[0].fill);
// The typed hex and the drag that followed it within the coalesce window
// are ONE step, the way a burst of nudges is: one Undo returns the band to
// the color it had when the picker opened.
ok(st === '#e8f0fb', 'one Undo takes back the whole picker session (' + st + ')');
await page.evaluate(() => document.getElementById('ps-lredo').click());
await page.waitForTimeout(300);
ok(/^#[0-9a-f]{6}$/.test(await page.evaluate(() => window.PS_SHELL.chart().items[0].bands[0].fill)),
   'Redo brings the picked color back');
await page.evaluate(() => { const it = window.PS_SHELL.chart().items[0]; it.bands[0].fill = '#ffcc00'; });
await gp('band', 'between');
await gp('band', 'fill');
pop = await dockState();
ok(pop.open && pop.hex === '#ffcc00', 'the picker comes back on the color the band has now');

console.log('case 2: a tick click opens the tick; widths and length');
const tick = await page.evaluate(sel => {
    const r = document.querySelector(sel + ' [data-role="lay-tick"][data-idx="2"]').getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}, itemNode(tl.id));
await page.mouse.click(tick.x, tick.y);
await page.waitForTimeout(400);
ok(await page.evaluate(() => { const p = window.PS_SHELL.timelinePart(), v = window.PS_SHELL.timelinePanel();
       return !!p && p.kind === 'tick' && p.idx === 2 && v.tab === 'tick' &&
              document.getElementById('ps-ltl-title').textContent === 'Tick - Step 2'; }),
   'clicking a tick (no drag) opens that tick, on its Tick tab, named in the title bar');
await gp('tick', 'width');
await page.fill('#ps-ltl-part input[data-ltl-tick="width"]', '3');
await page.waitForTimeout(250);
await page.evaluate(() => document.activeElement.blur());
// The widths and the length of every tick belong to the line.
await page.evaluate(id => window.PS_SHELL.selectTimelinePart(id, 'line', -1), tl.id);
await page.waitForTimeout(200);
await gp(null, 'ticks');
await page.fill('#ps-ltl-tickw-num', '2');
await page.dispatchEvent('#ps-ltl-tickw-num', 'change');
await page.waitForTimeout(250);
await page.fill('#ps-ltl-tickl-num', '20');
await page.dispatchEvent('#ps-ltl-tickl-num', 'change');
await page.waitForTimeout(250);
await gp(null, 'width');
await page.fill('#ps-ltl-width-num', '3');
await page.dispatchEvent('#ps-ltl-width-num', 'change');
await page.waitForTimeout(250);
st = await page.evaluate(sel => {
    const it = window.PS_SHELL.chart().items[0];
    const lines = Array.from(document.querySelectorAll(sel + ' line'))
        .map(l => l.getAttribute('stroke-width') + '@' +
                  (Number(l.getAttribute('y2')) - Number(l.getAttribute('y1'))));
    return { widths: it.ticks.map(t => t.width), tickWidth: it.tickWidth, tickLen: it.tickLen,
             width: it.width, lines,
             path: document.querySelector(sel + ' path').getAttribute('stroke-width') };
}, itemNode(tl.id));
ok(st.widths[2] === 3 && st.widths[0] == null && st.tickWidth === 2 && st.tickLen === 20 && st.width === 3,
   'one tick at 3, every other tick at 2, ticks 20 long, the line at 3');
ok(st.lines.join(' ') === '2@20 2@20 3@20 2@20' && st.path === '3',
   'the canvas draws exactly that (' + st.lines.join(' ') + ')');
let svg = (await page.evaluate(() => window.PS_SHELL.exportSource('white'))).svg;
ok((svg.match(/<line [^>]*stroke-width="2"/g) || []).length === 3 &&
   (svg.match(/<line [^>]*stroke-width="3"/g) || []).length === 1,
   'and the export draws the same widths');

console.log('case 3: custom-color chips on the timeline, box, and arrow rows');
await page.evaluate(id => window.PS_SHELL.selectTimelinePart(id, null), tl.id);
await page.waitForTimeout(200);
await gp('timeline', 'color');
await typeHex('#0055aa', '#ps-ltl-tlcc-dock');
st = await page.evaluate(() => ({ color: window.PS_SHELL.chart().items[0].color,
    pressed: document.querySelectorAll('#ps-ltl-tlcc-quick [aria-pressed="true"]').length,
    chip: document.getElementById('ps-ltl-tlcc-cur').style.background }));
ok(st.color === '#0055aa' && st.pressed === 0 && st.chip === 'rgb(0, 85, 170)',
   'the timeline takes a custom color and its chip shows it as the current one');
await page.evaluate(() => window.PS_SHELL.runCommand('insert-box'));
await page.waitForTimeout(300);
await page.click('#ps-lbox-bordercolor');
await page.waitForTimeout(250);
await typeHex('#aa0000');
await page.click('#ps-lcolorpop .ps-lcp-done');
await page.waitForTimeout(200);
await page.click('#ps-lbox-fillcustom');
await page.waitForTimeout(250);
await typeHex('#eeeeff');
await page.click('#ps-lcolorpop .ps-lcp-done');
await page.waitForTimeout(200);
st = await page.evaluate(() => {
    const b = window.PS_SHELL.chart().items.find(i => i.kind === 'box');
    const n = document.querySelector('.ps-litem[data-item-id="' + b.id + '"] .ps-lbox');
    return { borderColor: b.borderColor, fill: b.fill,
             css: getComputedStyle(n).borderTopColor + ' / ' + getComputedStyle(n).backgroundColor };
});
ok(st.borderColor === '#aa0000' && st.fill === '#eeeeff' &&
   st.css === 'rgb(170, 0, 0) / rgb(238, 238, 255)',
   'a box takes a custom border color and fill, painted on the canvas');
svg = (await page.evaluate(() => window.PS_SHELL.exportSource('white'))).svg;
ok(/<rect[^>]*fill="#eeeeff"[^>]*stroke="#aa0000"/.test(svg), 'and the export carries both');
await page.evaluate(() => window.PS_SHELL.runCommand('insert-arrow'));
await page.waitForTimeout(300);
await page.click('#ps-larrow-custom');
await page.waitForTimeout(250);
await typeHex('#008800');
await page.mouse.click(700, 820);
await page.waitForTimeout(250);
st = await page.evaluate(() => ({ color: window.PS_SHELL.chart().items.find(i => i.kind === 'arrow').color,
                                  open: document.getElementById('ps-lcolorpop').style.display }));
ok(st.color === '#008800' && st.open === 'none',
   'an arrow takes a custom color and a press outside closes the picker');

ok(errors.length === 0, 'no page errors (' + errors.join(' | ') + ')');
await browser.close();
console.log('layout-parts-polish-check: PASS');
