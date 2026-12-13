// Graphical accuracy audit, Dec 2026 (GA-01 to GA-06), with the audit's
// controls beside each failing case. Data and options are the audit's
// synthetic specs, set up through PS_SHELL.
//
//   GA-01 subject lines join one person's scores, also around a gap.
//   GA-02 an automatic Y fits the bins of a user-fixed X range.
//   GA-03 the requested last edge is exact, so the maximum is counted.
//   GA-04 decimal data fall in the bins their labels print.
//   GA-05 tiny-step X labels are short enough not to collide.
//   GA-06 bars clipped at a fixed Y range do not enlarge the export.
//
// Run from the repo root: node standalone/verify/graphical-accuracy-dec2026-check.mjs
import path from 'node:path';
import { createRequire } from 'node:module';

function loadPlaywright() {
    const req = createRequire(import.meta.url);
    for (const base of [process.cwd(), '/private/tmp', '/opt/node22/lib/node_modules']) {
        try { return req(req.resolve('playwright', { paths: [base] })); } catch (e) {}
    }
    return req('playwright');
}
const { chromium } = loadPlaywright();
const HERE = new URL('.', import.meta.url).pathname;
const PAGE = 'file://' + (process.env.PS_PAGE ? path.resolve(process.env.PS_PAGE) : path.resolve(HERE, '..', 'index.html'));

let pass = 0, fail = 0;
function ok(cond, label) {
    if (cond) { pass++; console.log('  ok  ' + label); }
    else { fail++; console.log('  FAIL ' + label); }
}
const J = v => JSON.stringify(v);
const browser = await chromium.launch();
const pageErrors = [];
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await ctx.newPage();
page.on('pageerror', e => pageErrors.push(String(e)));
await page.addInitScript(() => { try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} });
await page.goto(PAGE); await page.waitForTimeout(900);
if (await page.locator('#ps-welcome-new').isVisible().catch(() => false)) {
    await page.click('#ps-welcome-new'); await page.waitForTimeout(300);
}

const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const RM = { graphType: 'line', showDataPoints: true, connectSubjects: true, errorBarType: 'none' };
const HIST = (bins, lo, hi, stat) => ({ graphType: 'histogram', histBins: bins, histStat: stat || 'count',
    xMinOverride: true, xMin: lo, xMaxOverride: true, xMax: hi });
const SPECS = {
    flat: ['rmplotbuilder', ['A', 'B', 'C'], [[2, 2, 2], [5, 5, 5], [8, 8, 8], [11, 11, 11], [14, 14, 14]], { measures: ['A', 'B', 'C'] }, RM],
    gap: ['rmplotbuilder', ['A', 'B', 'C'], [[2, 2, 2], [5, null, 5], [8, 8, 8], [11, 11, 11], [14, 14, 14]], { measures: ['A', 'B', 'C'] }, RM],
    firstgap: ['rmplotbuilder', ['A', 'B', 'C'], [[2, 2, 2], [null, 5, 5], [8, 8, 8], [11, 11, 11], [14, 14, 14]], { measures: ['A', 'B', 'C'] }, RM],
    lastgap: ['rmplotbuilder', ['A', 'B', 'C'], [[2, 2, 2], [5, 5, null], [8, 8, 8], [11, 11, 11], [14, 14, 14]], { measures: ['A', 'B', 'C'] }, RM],
    exact: ['distplotbuilder', ['X'], seq(20, i => [i]), { var: 'X' }, HIST(5, 0, 20)],
    wide: ['distplotbuilder', ['X'], seq(20, i => [i]), { var: 'X' }, HIST(5, 0, 100)],
    tall: ['distplotbuilder', ['X'], seq(20, i => [i]), { var: 'X' }, HIST(5, 0, 40)],
    wprop: ['distplotbuilder', ['X'], seq(20, i => [i]), { var: 'X' }, HIST(5, 0, 100, 'proportion')],
    edge: ['distplotbuilder', ['X'], seq(16, i => [i]), { var: 'X' }, HIST(11, 0, 15)],
    edgecontrol: ['distplotbuilder', ['X'], seq(16, i => [i]), { var: 'X' }, HIST(10, 0, 15)],
    edge9: ['distplotbuilder', ['X'], seq(10, i => [[0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9][i]]), { var: 'X' }, HIST(3, 0, 0.9)],
    tenth: ['distplotbuilder', ['X'], [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1].map(v => [v]), { var: 'X' }, HIST(10, 0, 1)],
    integer: ['distplotbuilder', ['X'], seq(11, i => [i]), { var: 'X' }, HIST(10, 0, 10)],
    shift: ['distplotbuilder', ['X'], [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7].map(v => [v]), { var: 'X' }, HIST(10, -0.3, 0.7)],
    thousand: ['distplotbuilder', ['X'], [1000, 1000.1, 1000.2, 1000.3, 1000.4, 1000.5, 1000.6, 1000.7, 1000.8, 1000.9, 1001].map(v => [v]), { var: 'X' }, HIST(10, 1000, 1001)],
    narrow: ['xyplotbuilder', ['X', 'Y'], seq(7, i => [i * 1e-12, i]), { xvar: 'X', yvar: 'Y' },
        { graphType: 'scatter', xyFitType: 'none', xMinOverride: true, xMin: 0, xMaxOverride: true, xMax: 6e-12, xIntervalOverride: true, xInterval: 1e-12 }],
    minutes: ['xyplotbuilder', ['X', 'Y'], seq(11, i => [i * 1e-6, i]), { xvar: 'X', yvar: 'Y' },
        { graphType: 'scatter', xyFitType: 'none', xMinOverride: true, xMin: 0, xMaxOverride: true, xMax: 1e-5, xIntervalOverride: true, xInterval: 1e-6 }],
    quarter: ['xyplotbuilder', ['X', 'Y'], seq(5, i => [i * 0.25, i]), { xvar: 'X', yvar: 'Y' },
        { graphType: 'scatter', xyFitType: 'none', xMinOverride: true, xMin: 0, xMaxOverride: true, xMax: 1, xIntervalOverride: true, xInterval: 0.25 }],
};
const BARS = [['A', 1], ['A', 3], ['B', 6], ['B', 8], ['C', 9], ['C', 11]];
const BAR = { graphType: 'bar', errorBarType: 'none', barCornerRadius: 0 };
const CUT = { yMinOverride: true, yMin: 5, yMaxOverride: true, yMax: 9, yIntervalOverride: true, yInterval: 1 };
SPECS.nocut = ['plotbuilder', ['Cat', 'Y'], BARS, { xvar: 'Cat', yvar: 'Y' }, BAR];
SPECS.cut = ['plotbuilder', ['Cat', 'Y'], BARS, { xvar: 'Cat', yvar: 'Y' }, { ...BAR, ...CUT }];
SPECS.nocuth = ['plotbuilder', ['Cat', 'Y'], BARS, { xvar: 'Cat', yvar: 'Y' }, { ...BAR, chartOrientation: 'horizontal' }];
SPECS.cuth = ['plotbuilder', ['Cat', 'Y'], BARS, { xvar: 'Cat', yvar: 'Y' }, { ...BAR, ...CUT, chartOrientation: 'horizontal' }];

// Set up one case and read what was drawn.
async function draw(name) {
    const [mod, h, rows, roles, opts] = SPECS[name];
    return page.evaluate(async ([name, mod, h, rows, roles, opts]) => {
        const S = PS_SHELL, w = ms => new Promise(r => setTimeout(r, ms));
        const types = {}; for (const c of h) types[c] = c === 'Cat' ? 'nominal' : 'continuous';
        S.loadTable(name, h, rows.map(r => r.map(v => v == null ? '' : String(v))), types);
        S.chart().options[mod] = Object.assign({}, opts);
        S.setModule(mod); S.setRoles(mod, roles); S.setWorkspace('chart');
        await w(1800);
        const svg = [...document.querySelectorAll('.graphbuilder2-host svg')]
            .sort((a, b) => (b.clientWidth * b.clientHeight) - (a.clientWidth * a.clientHeight))[0];
        const out = { name };
        // Subject connector segments, in screen pixels.
        out.segs = [];
        for (const p of svg.querySelectorAll('[data-role="subject-connector"]')) {
            const nums = (p.getAttribute('d') || '').match(/-?\d+(\.\d+)?(e-?\d+)?/g) || [];
            for (let i = 0; i + 3 < nums.length; i += 4) out.segs.push(nums.slice(i, i + 4).map(Number));
        }
        // Y axis: the largest tick value and its pixel, the baseline pixel.
        // (y tick labels carry no role: right-anchored numeric text that is
        // not an x tick label)
        const yt = [...svg.querySelectorAll('text[text-anchor="end"]:not([data-role])')]
            .filter(t => /^-?[\d.]+(e-?\d+)?$/.test(t.textContent.trim()))
            .map(t => ({ v: Number(t.textContent.replace(/[^\d.eE+-]/g, '')), y: t.getBoundingClientRect().top + t.getBoundingClientRect().height / 2 }))
            .filter(t => isFinite(t.v));
        out.yTicks = yt.map(t => t.v);
        // X tick labels with their boxes.
        out.xLabels = [...svg.querySelectorAll('[data-role="x-tick-label"]')].map(t => {
            const r = t.getBoundingClientRect(); return { text: t.textContent, left: r.left, right: r.right };
        });
        out.bins = window.__gb2_distBinsDrawn;
        // The Bins table, when there is one.
        if (mod === 'distplotbuilder') {
            const btn = document.querySelector('.graphbuilder2-host button[title="Statistics"]');
            if (btn && !document.querySelector('[data-st-pane]')) {
                btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
                btn.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); btn.click(); await w(800);
            }
            const tab = document.querySelector('[data-st-tab="bins"]'); if (tab) { tab.click(); await w(400); }
            const pane = document.querySelector('[data-st-pane="bins"]');
            out.binRows = pane ? [...pane.querySelectorAll('tbody tr')].map(tr => [...tr.cells].map(c => c.innerText.trim())) : null;
            const close = document.querySelector('[data-st-close], .graphbuilder2-host button[title="Statistics"]');
        }
        // The exported figure's size.
        try {
            const src = await S.exportSource();
            const txt = typeof src === 'string' ? src : (src && (src.svg || src.text || src.markup)) || '';
            const m = /<svg[^>]*>/.exec(txt);
            const tag = m ? m[0] : '';
            const num = k => { const r = new RegExp('\\s' + k + '="([\\d.]+)').exec(tag); return r ? Number(r[1]) : null; };
            out.exportW = num('width'); out.exportH = num('height');
            if (src && typeof src === 'object') { out.srcKeys = Object.keys(src); if (src.width) out.exportW = src.width; if (src.height) out.exportH = src.height; }
        } catch (e) { out.exportError = String(e); }
        return out;
    }, [name, mod, h, rows, roles, opts]);
}

// ---- GA-01 ----
for (const name of ['flat', 'gap', 'firstgap', 'lastgap']) {
    const r = await draw(name);
    const slanted = r.segs.filter(s => Math.abs(s[3] - s[1]) > 0.5);
    ok(r.segs.length >= 9 && slanted.length === 0,
        'GA-01 ' + name + ': ' + r.segs.length + ' subject segments, none joining two people (' + slanted.length + ' slanted)');
}

// ---- GA-02 ----
for (const [name, need] of [['exact', 4], ['wide', 20], ['tall', 8], ['wprop', 1]]) {
    const r = await draw(name);
    const top = Math.max(...r.yTicks);
    ok(top >= need - 1e-9 && (name !== 'exact' || top < 8), 'GA-02 ' + name + ': the automatic Y reaches ' + top + ', the tallest bin is ' + need + ' (' + J(r.yTicks) + ')');
}

// ---- GA-03 / GA-04 ----
const counts = r => (r.binRows || []).filter(row => / to /.test(row[0] || '')).map(row => Number(row[1]));
for (const [name, want] of [
    ['edge', [1, 2, 1, 2, 1, 2, 1, 2, 1, 1, 2].map(() => null)],
    ['edgecontrol', null], ['edge9', [3, 3, 4]],
    ['tenth', [1, 1, 1, 1, 1, 1, 1, 1, 1, 2]], ['integer', [1, 1, 1, 1, 1, 1, 1, 1, 1, 2]],
    ['shift', [1, 1, 1, 1, 1, 1, 1, 1, 1, 2]], ['thousand', [1, 1, 1, 1, 1, 1, 1, 1, 1, 2]]]) {
    const r = await draw(name);
    const c = counts(r), total = c.reduce((a, b) => a + b, 0);
    const n = SPECS[name][2].length;
    if (name === 'edge' || name === 'edgecontrol') {
        ok(total === n && (name !== 'edge' || c[c.length - 1] === 2), 'GA-03 ' + name + ': all ' + n + ' values counted, last bin ' + c[c.length - 1] + ' (' + J(c) + ')');
    } else {
        ok(J(c) === J(want), (name === 'edge9' ? 'GA-03 ' : 'GA-04 ') + name + ': bins ' + J(c) + (J(c) === J(want) ? '' : ' (want ' + J(want) + ')'));
    }
}

// ---- GA-05 ----
for (const name of ['narrow', 'minutes', 'quarter']) {
    const r = await draw(name);
    const L = r.xLabels.slice().sort((a, b) => a.left - b.left);
    let worst = 0;
    for (let i = 1; i < L.length; i++) worst = Math.max(worst, L[i - 1].right - L[i].left);
    const distinct = new Set(L.map(l => l.text)).size === L.length;
    ok(L.length >= 5 && worst <= 0 && distinct, 'GA-05 ' + name + ': ' + L.length + ' distinct labels, worst overlap ' + worst.toFixed(1) + ' px (' + J(L.map(l => l.text)) + ')');
}

// ---- GA-06 ----
{
    const nocut = await draw('nocut'), cut = await draw('cut');
    const nocuth = await draw('nocuth'), cuth = await draw('cuth');
    if (cut.exportError) ok(false, 'GA-06: export failed ' + cut.exportError);
    ok(cut.exportH != null && cut.exportH <= nocut.exportH + 1 && cut.exportW <= nocut.exportW + 1,
        'GA-06 vertical: clipped bars export at ' + cut.exportW + ' x ' + cut.exportH + ', the unclipped chart at ' + nocut.exportW + ' x ' + nocut.exportH);
    ok(cuth.exportW != null && cuth.exportW <= nocuth.exportW + 1 && cuth.exportH <= nocuth.exportH + 1,
        'GA-06 horizontal: clipped bars export at ' + cuth.exportW + ' x ' + cuth.exportH + ', the unclipped chart at ' + nocuth.exportW + ' x ' + nocuth.exportH);
}

ok(pageErrors.length === 0, 'no page errors (' + pageErrors.slice(0, 2).join(' | ') + ')');
console.log((fail === 0 ? 'GRAPHICAL ACCURACY DEC 2026 CHECK PASS' : 'GRAPHICAL ACCURACY DEC 2026 CHECK FAIL') + ' (' + pass + ' ok, ' + fail + ' failing)');
await browser.close();
process.exit(fail === 0 ? 0 : 1);
