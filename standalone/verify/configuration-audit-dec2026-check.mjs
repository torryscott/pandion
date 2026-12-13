// Configuration audit, Dec 2026 (CFG-01 to CFG-08). An outside audit drove
// the app's chart settings through exclusions, filters and missing group
// labels and compared each chart with a control whose data says the same
// thing a different way (an excluded cell against a blank one, a filtered
// row against a removed one). What must hold:
//   CFG-01  a cell whose every value is excluded draws no mean and no error
//           bar (bars, histograms, repeated measures), exactly as if blank
//   CFG-02  a filter that leaves no eligible row clears the chart, says so
//           and blocks Export; the chart returns with the rows
//   CFG-03  an excluded repeated-measures score does not move any other
//           visit's within-subject error bar (A and C 0.311805, B 0.757188)
//   CFG-04  the difference-adjusted 95% interval survives an exclusion
//           (Low half-width 7.28255)
//   CFG-05  a 99% interval with df = 1 uses t = 63.657, not a cap of 20
//   CFG-06  removing the last labelled person from a grouped or paneled
//           repeated-measures chart leaves nothing to draw, not five
//           unlabelled people
//   CFG-07  a scatter point with no group is not drawn in a group's color
//   CFG-08  free Y scales on wrapped distribution panels fit each panel's
//           histogram counts, Q-Q quantiles, 0-1 cumulative axis and
//           density, and the exports keep their size
// Fixtures: fixtures/configuration/cases.json (the audit's synthetic inputs).
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

function loadPlaywright() {
    for (const base of [process.cwd(), new URL('.', import.meta.url).pathname,
                        '/private/tmp', '/tmp']) {
        try { return createRequire(path.join(base, 'x.js'))('playwright'); }
        catch { /* next */ }
    }
    console.error('playwright not found');
    process.exit(2);
}
const { chromium } = loadPlaywright();
const here = new URL('.', import.meta.url).pathname;
const pageUrl = 'file://' + (process.env.PS_PAGE
    ? path.resolve(process.env.PS_PAGE) : path.resolve(here, '..', 'index.html'));
const CASES = JSON.parse(fs.readFileSync(path.join(here, 'fixtures/configuration/cases.json'), 'utf8'));
let failed = 0, passed = 0;
function ok(cond, msg) {
    if (cond) { passed++; console.log('  ok  ' + msg); }
    else { failed++; console.log('  FAIL  ' + msg); }
}
const near = (a, b, tol) => typeof a === 'number' && Math.abs(a - b) <= (tol || 1e-5);

const browser = await chromium.launch();
async function open() {
    const page = await browser.newPage({ viewport: { width: 1400, height: 950 } });
    page.__errors = [];
    page.on('pageerror', e => page.__errors.push(String(e)));
    await page.addInitScript(() => { try { localStorage.setItem('psstandalone.coach.clickToEdit.v1', '1'); } catch (e) {} });
    await page.goto(pageUrl);
    await page.waitForTimeout(700);
    if (await page.locator('#ps-welcome-new').isVisible().catch(() => false)) {
        await page.click('#ps-welcome-new'); await page.waitForTimeout(400);
    }
    return page;
}
// Load a case, draw it, then apply its exclusions and filter (the audit's
// order: the change lands on a chart that was already drawn).
async function run(page, name, extra) {
    return page.evaluate(async ({ s, extra }) => {
        const w = ms => new Promise(r => setTimeout(r, ms)); const S = window.PS_SHELL;
        S.loadTable('case', s.h, s.rows.map(r => r.map(v => v == null ? '' : String(v))), s.types, null);
        await w(500);
        S.setModule(s.m); S.setRoles(s.m, s.roles); await w(700);
        for (const k in s.opts) { window.setOption(k, s.opts[k]); await w(80); }
        await w(900);
        if (s.cells) for (const [c, r] of s.cells) S.setExcluded(c, r, true);
        if (s.limit != null) S.setFilters([{ col: 'ID', op: 'le', value: String(s.limit) }]);
        S.setWorkspace('chart'); await w(1500);
        return true;
    }, { s: CASES[name], extra });
}
const state = page => page.evaluate(async () => {
    const S = window.PS_SHELL;
    const raw = S.buildRaw();
    const sb = b => ({ x: b.x, g: b.group == null ? '' : b.group, mean: b.mean, se: b.se, n: b.n });
    const svg = [...document.querySelectorAll('svg[data-role="gb2-chart-svg"]')]
        .filter(e => e.getBoundingClientRect().width > 0)[0] || null;
    let d = null; try { d = window.gb2_undo.getData(); } catch (e) {}
    let exportOk = false, exportSize = null;
    try {
        const x = await S.exportSource();
        const src = String((x && x.svg) || x || '');
        exportOk = /^<svg/.test(src);
        const m = src.match(/<svg[^>]*\swidth="([\d.]+)[^"]*"[^>]*\sheight="([\d.]+)/);
        if (m) exportSize = [+m[1], +m[2]];
    } catch (e) {}
    const ticks = {};
    if (svg) for (const t of svg.querySelectorAll('text[text-anchor="end"]:not([data-role])')) {
        const v = parseFloat(t.textContent.replace('−', '-'));
        if (!isFinite(v)) continue;
        const k = Math.round(t.getBoundingClientRect().right / 40);
        (ticks[k] = ticks[k] || []).push(v);
    }
    return {
        placeholder: raw.placeholder || null,
        bars: raw.payload && Array.isArray(raw.payload.bars) ? raw.payload.bars.map(sb) : null,
        eng: d && Array.isArray(d.bars) && svg ? d.bars.map(sb) : null,
        xy: raw.payload && raw.payload.xyPoints,
        guided: !!document.querySelector('.ps-guided-empty'),
        chart: !!svg,
        ghosts: svg ? svg.querySelectorAll('[data-role="data-point-hidden"]').length : 0,
        exportOk, exportSize,
        panelTicks: Object.values(ticks).map(a => Math.max.apply(null, a))
    };
});
const sameBars = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length &&
    a.every((x, i) => x.x === b[i].x && x.g === b[i].g && x.n === b[i].n &&
                      near(x.mean, b[i].mean, 1e-9) && near(x.se, b[i].se, 1e-9));
const bar = (bs, x, g) => (bs || []).find(b => b.x === x && (g == null || b.g === g));

// ---- CFG-01: wholly excluded cells -----------------------------------------
console.log('CFG-01: a wholly excluded cell draws no summary');
for (const base of ['whole', 'wholeHist', 'wholeRm']) {
    const p = await open();
    await run(p, base + '-blank'); const blank = await state(p);
    await run(p, base + '-exclude'); const ex = await state(p);
    ok(sameBars(ex.bars, blank.bars), `${base}: the data layer matches the blank control`);
    ok(sameBars(ex.eng, blank.eng), `${base}: the drawn cells match the blank control`);
    if (base === 'whole') ok(!bar(ex.eng, 'Low'), 'whole: no Low mean or error bar is drawn');
    await p.close();
}

// ---- CFG-03/04/05: intervals after one exclusion -----------------------------
console.log('CFG-03/04/05: intervals use the eligible values');
{
    const p = await open();
    await run(p, 'extreme-exclude'); const ex = await state(p);
    for (const [x, hw] of [['A', 0.311805], ['B', 0.757188], ['C', 0.311805]])
        ok(near(bar(ex.eng, x) && bar(ex.eng, x).se, hw, 1e-6),
           `extreme-exclude: ${x} within-subject half-width ${hw} (got ${bar(ex.eng, x) && bar(ex.eng, x).se})`);
    const bPts = await p.evaluate(() => { const b = window.PS_SHELL.buildPayload().bars.find(b => b.x === 'B'); return [b.values.length, b.n]; });
    ok(bPts[0] === 6 && bPts[1] === 5, `extreme-exclude: B keeps the excluded score for its marker, n = 5 (${bPts})`);
    await run(p, 'adjust-exclude'); const adj = await state(p);
    ok(near(bar(adj.eng, 'Low').se, 7.28255, 1e-5), `adjust-exclude: Low difference-adjusted half-width 7.28255 (got ${bar(adj.eng, 'Low').se})`);
    ok(near(bar(adj.eng, 'Low').mean, 15.2, 1e-9), 'adjust-exclude: Low mean 15.2');
    await run(p, 'two-exclude'); const two = await state(p);
    ok(near(bar(two.eng, 'Low').se, 63.65674, 1e-5), `two-exclude: Low 99% half-width 63.65674 (got ${bar(two.eng, 'Low').se})`);
    await run(p, 'two95-exclude'); const two95 = await state(p);
    ok(near(bar(two95.eng, 'Low').se, 12.7062, 1e-4), `two95-exclude control: Low 95% half-width 12.7062 (got ${bar(two95.eng, 'Low').se})`);
    await run(p, 'facet-key'); const fk = await state(p);
    ok(fk.ghosts === 1 && bar(fk.eng, 'East ¦ Low').n === 2 && bar(fk.eng, 'West ¦ Low').n === 3,
       'an exclusion in one panel leaves the same position in the other panel alone');
    ok(!p.__errors.length, 'no page errors' + (p.__errors.length ? ': ' + p.__errors.join('; ') : ''));
    await p.close();
}

// ---- CFG-02: a filter that leaves nothing ------------------------------------
console.log('CFG-02: an empty selection clears the chart and blocks export');
for (const [name, mod] of [['cg-empty', 'Compare Groups'], ['dist-empty', 'Distribution']]) {
    const p = await open();
    await run(p, name.replace('-empty', '-before') in CASES ? name.replace('-empty', '-before') : name);
    const before = await state(p);
    ok(before.chart && before.exportOk, `${mod}: the starting chart draws and exports`);
    await run(p, name); let st = await state(p);
    ok(!st.chart && st.guided && /No rows are left to plot/.test(st.placeholder || ''),
       `${mod}: ID <= 5 leaves no chart, with a message`);
    ok(!st.exportOk, `${mod}: Export is refused`);
    // The audit's transition: 6, 5, 6, 5 on a live chart.
    const seq = [];
    for (const lim of ['6', '5', '6', '5']) {
        seq.push(await p.evaluate(async (lim) => {
            const w = ms => new Promise(r => setTimeout(r, ms)); const S = window.PS_SHELL;
            S.setFilters([{ col: 'ID', op: 'le', value: lim }]); S.setWorkspace('chart');
            const tl = [];
            for (let i = 0; i < 12; i++) {
                await w(150);
                tl.push(!![...document.querySelectorAll('svg[data-role="gb2-chart-svg"]')]
                    .filter(e => e.getBoundingClientRect().width > 0).length);
            }
            return { lim, tl };
        }, lim));
    }
    ok(seq.every(s => s.lim === '6' ? s.tl[s.tl.length - 1] : s.tl.every(v => !v)),
       `${mod}: limits 6, 5, 6, 5 show the chart only at 6 (${seq.map(s => s.lim + ':' + s.tl.map(v => v ? 1 : 0).join('')).join(' ')})`);
    st = await state(p);
    ok(!st.chart && !st.exportOk, `${mod}: still empty and blocked at the end`);
    await p.close();
}

// ---- CFG-06: repeated measures with no labelled person -----------------------
console.log('CFG-06: an assigned role with no level is not the ungrouped chart');
{
    const p = await open();
    await run(p, 'rm-keep'); const keep = await state(p);
    ok(keep.bars && keep.bars.length === 3 && keep.bars.every(b => b.g === 'Red' && b.n === 1),
       'rm-keep control: one Red person per visit');
    for (const name of ['rm-empty', 'rm-facet', 'rm-exclude']) {
        await run(p, name); const st = await state(p);
        ok(!st.chart && /No rows are left to plot/.test(st.placeholder || '') && !st.exportOk,
           `${name}: nothing is drawn and Export is refused`);
    }
    await p.close();
}

// ---- CFG-07: scatter point without a group -----------------------------------
console.log('CFG-07: a point with no group takes no group color');
for (const name of ['team-excluded', 'team-missing']) {
    const p = await open();
    await run(p, name); const st = await state(p);
    const xy = st.xy || {};
    const groups = xy.groups || [];
    ok(Array.isArray(xy.xs) && xy.xs.length === 11 && groups.every(g => g === 'Blue' || g === 'Red'),
       `${name}: 11 points, every one in Blue or Red (${xy.xs && xy.xs.length})`);
    ok(!(xy.xs || []).some((x, i) => x === 9 && xy.ys[i] === 55), `${name}: the unassigned point (9, 55) is not drawn`);
    await p.close();
}
// ---- CFG-08: free Y on wrapped distribution panels ---------------------------
console.log('CFG-08: free panel scales fit each distribution');
{
    const p = await open();
    const expect = {
        'histogram-free': t => t >= 10 && t < 20,
        'qq-free': t => t >= 10 && t < 20,
        'ecdf-free': t => t === 1,
        'density-free': t => t >= 0.2 && t < 0.5,
        'ecdf-zero': t => t === 1,
        'density-zero': t => t > 1 && t < 10
    };
    for (const name of Object.keys(expect)) {
        // A fresh page per case: chart options persist across loadTable.
        const q = await open();
        await run(q, name); const st = await state(q);
        if (q.__errors.length) p.__errors.push(...q.__errors);
        await q.close();
        ok(st.panelTicks.length === 2 && st.panelTicks.every(expect[name]),
           `${name}: each panel's axis reaches its own data (${st.panelTicks.join(', ')})`);
        if (st.exportSize)
            ok(st.exportSize[0] < 2000 && st.exportSize[1] < 2000,
               `${name}: export keeps its size (${st.exportSize.join(' x ')})`);
    }
    const q2 = await open();
    await run(q2, 'histogram-wrap'); const shared = await state(q2);
    await q2.close();
    ok(shared.panelTicks.length >= 1 && shared.panelTicks.every(t => t >= 10 && t < 20),
       `histogram-wrap control: shared axis reaches the count of 11 (${shared.panelTicks.join(', ')})`);
    ok(!p.__errors.length, 'no page errors' + (p.__errors.length ? ': ' + p.__errors.join('; ') : ''));
    await p.close();
}

await browser.close();
console.log(failed ? `CONFIGURATION AUDIT CHECK FAIL (${passed} ok, ${failed} failing)`
                   : `CONFIGURATION AUDIT CHECK PASS (${passed} ok, 0 failing)`);
process.exit(failed ? 1 : 0);
