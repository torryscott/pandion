// Numerical stress audit, Dec 2026 (NS-01 to NS-05, follow-ups A to C).
//
// Most of this audit was measured on a build that predates the statistical
// audit's STAT-02/04/05/06 fixes, and those fixes already cover NS-01 to
// NS-03, NS-05's W and p, and follow-ups A and B; the cases below keep them
// covered. What was still open is range: at 2^530 a variance does not exist
// as a double and at 2^-550 it underflows, so the moment-based tests and
// the Statistics panel's skew failed at those scales (NS-04, follow-up C,
// and the skew half of NS-05).
//
//   order   identical groups in any order: t = 0 (to 1e-12), p = 1, F ~ 0,
//           and the flipped order gives the same p as the same order.
//   range   Welch, Student, paired t, one-way and Welch ANOVA, Pearson and
//           the linear fit at 2^300, 2^-310, 2^530 and 2^-550 match the
//           unscaled data; means and SDs come back in the data's units.
//   flat    constant columns still give no r and no W (follow-up A).
//   panel   the Statistics panel gives the same Pairs row and the same
//           Distribution reading (W, p, skew) at 2^530 and 2^-550.
//
// Run from the repo root: node standalone/verify/stress-audit-dec2026-check.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const ROOT = path.resolve(new URL('.', import.meta.url).pathname, '..', '..');
let pass = 0, fail = 0;
function ok(cond, label) {
    if (cond) { pass++; console.log('  ok  ' + label); }
    else { fail++; console.log('  FAIL ' + label); }
}
const near = (a, b, rel) => (a === b) ||
    Math.abs(a - b) <= rel * Math.max(Math.abs(a), Math.abs(b), 1e-300);
const w = {};
new Function('window', fs.readFileSync(path.join(ROOT, 'standalone/js/ps-stat.js'), 'utf8'))(w);
const P = w.PSStat;
const wsrc = fs.readFileSync(path.join(ROOT, 'inst/widget/graphbuilder2.js'), 'utf8');
const s0 = wsrc.indexOf('    var _gb2Stats = {'), s1 = wsrc.indexOf('\n    };', s0);
const G = new Function(wsrc.slice(s0, s1 + 7) + '\nreturn _gb2Stats;')();

// ---------------------------------------------------------------- order
console.log('order: identical groups, any order');
for (const [tag, n, k, p] of [['clock', 19, 2, -20], ['meter', 45, 2, -18], ['five', 13, 5, -22], ['wide', 149, 2, -16]]) {
    const x = Array.from({ length: n }, (_, i) => 2 ** 30 + Math.floor(k * i / n) * 2 ** p);
    const y = x.slice().reverse();
    const res = {};
    for (const [mode, a, b] of [['same', x, x], ['flip', x, y], ['down', y, y], ['rev', y, x]]) {
        res[mode] = { welch: G.welchT(a, b), student: G.studentT(a, b),
                      anova: G.oneWayANOVA([a, b]), welchF: G.welchANOVA([a, b]) };
    }
    const all = Object.values(res);
    ok(all.every(r => r.welch && Math.abs(r.welch.t) < 1e-12 && r.welch.p > 1 - 1e-12 &&
                      r.student && Math.abs(r.student.t) < 1e-12 && r.student.p > 1 - 1e-12),
       tag + ': Welch and Student t are 0 with p = 1 in every order');
    ok(all.every(r => r.anova && r.anova.F < 1e-20 && r.anova.p > 1 - 1e-12 &&
                      r.welchF && r.welchF.F < 1e-20 && r.welchF.p > 1 - 1e-12),
       tag + ': ordinary and Welch F are 0 with p = 1 in every order');
    ok(res.flip.welch.p === res.same.welch.p && near(res.rev.welch.df, res.same.welch.df, 1e-12),
       tag + ': reversing one group changes nothing (p ' + res.flip.welch.p + ', df ' + res.flip.welch.df + ')');
}

// ---------------------------------------------------------------- range
console.log('range: results do not depend on the units');
const controls = {
    bridge: { a: [1, 2, 3, 4, 5, 6], b: [3, 4, 6, 6, 8, 12] },
    difference: { a: [1, 2, 3, 4, 5, 6], b: [6, 7, 8, 9, 10, 11.5] },
    paired: { a: [1, 2, 3, 4, 5, 6], b: [3, 5, 6, 8, 8, 11] },
    origin: { a: [-20, 18, -14, -20, 3, 7], b: [0, -15, -8, -12, 4, 1] }
};
const methods = {
    welch: (a, b) => G.welchT(a, b), student: (a, b) => G.studentT(a, b),
    paired: (a, b) => G.pairedT(a, b),
    anova: (a, b) => G.oneWayANOVA([a, b]), welchF: (a, b) => G.welchANOVA([a, b]),
    pearson: (a, b) => P.pearsonTest(a, b), fit: (a, b) => P.linReg(a, b),
    d: (a, b) => ({ d: G.cohensD(a, b) })
};
const stat = { welch: ['t', 'df', 'p'], student: ['t', 'p'], paired: ['t', 'p'],
               anova: ['F', 'p', 'etaSq'], welchF: ['F', 'df2', 'p'], pearson: ['r', 'p'],
               fit: ['slope', 'r2'], d: ['d'] };
for (const power of [300, -310, 530, -550]) {
    const sc = 2 ** power;
    const bad = [];
    for (const [name, c] of Object.entries(controls)) {
        const A = c.a.map(v => v * sc), B = c.b.map(v => v * sc);
        for (const [m, fn] of Object.entries(methods)) {
            const r0 = fn(c.a, c.b), r1 = fn(A, B);
            if (!r0) continue;
            if (!r1) { bad.push(name + '/' + m + ' missing'); continue; }
            for (const k of stat[m])
                if (!near(r1[k], r0[k], 1e-12)) bad.push(name + '/' + m + '.' + k + ' ' + r1[k] + ' vs ' + r0[k]);
        }
    }
    ok(bad.length === 0, '2^' + power + ': every test matches the unscaled data' +
       (bad.length ? ' ' + bad.slice(0, 4).join('; ') : ''));
    const wt = G.welchT(controls.difference.a.map(v => v * sc), controls.difference.b.map(v => v * sc));
    const w0 = G.welchT(controls.difference.a, controls.difference.b);
    ok(wt && wt.m1 === w0.m1 * sc && wt.diff === w0.diff * sc && near(wt.sd2, w0.sd2 * sc, 1e-15),
       '2^' + power + ': Welch reports means, difference and SDs in the data\'s own units');
    const pt = G.pairedT(controls.paired.a.map(v => v * sc), controls.paired.b.map(v => v * sc));
    const p0 = G.pairedT(controls.paired.a, controls.paired.b);
    ok(pt && pt.mDiff === p0.mDiff * sc && near(pt.sdDiff, p0.sdDiff * sc, 1e-15),
       '2^' + power + ': the paired mean difference and its SD keep their units');
}
{
    const a = [1.5, 2.25, 3, 4.75, 5, 6.5], b = [2, 2.5, 3.75, 4, 6.25, 7];
    const r = G.welchT(a, b), f = G.oneWayANOVA([a, b]);
    ok(r && near(r.t * r.t, G.welchANOVA([a, b]).F, 1e-12) && near(G.studentT(a, b).t ** 2, f.F, 1e-12),
       'control: two-group F equals t squared (Welch and pooled)');
    ok(f.msw === f.msw && f.msw > 0 && near(f.msw, ((6 - 1) * G.variance(a) + (6 - 1) * G.variance(b)) / 10, 1e-14),
       'control: the ANOVA mean square stays in squared data units');
}

// ---------------------------------------------------------------- flat
console.log('flat: constant columns (follow-up A)');
{
    const c1 = [0.1, 0.1, 0.1, 0.1, 0.1, 0.1], c2 = [0.2, 0.2, 0.2, 0.2, 0.2, 0.2];
    ok(P.pearsonTest(c1, c2) === null && P.linReg(c1, c2) === null || P.pearsonTest(c1, c2) === null,
       'two constant columns give no Pearson r');
    ok(P.shapiroWilk(c1) === null, 'a constant column gives no W');
    ok(G.welchT(c1, c2) === null && G.oneWayANOVA([c1, c2]) === null,
       'two constant groups give no t and no F');
}

// ---------------------------------------------------------------- panel
console.log('panel: the Statistics panel at extreme scales');
function loadPlaywright() {
    const req = createRequire(import.meta.url);
    for (const base of [process.cwd(), '/private/tmp', '/opt/node22/lib/node_modules']) {
        try { return req(req.resolve('playwright', { paths: [base] })); } catch (e) {}
    }
    return req('playwright');
}
const { chromium } = loadPlaywright();
const PAGE = 'file://' + (process.env.PS_PAGE ? path.resolve(process.env.PS_PAGE)
                                              : path.join(ROOT, 'standalone', 'index.html'));
const browser = await chromium.launch();
const pageErrors = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function panel(build) {
    const ctx = await browser.newContext({ viewport: { width: 1490, height: 990 } });
    const page = await ctx.newPage();
    page.on('pageerror', e => pageErrors.push(String(e)));
    await page.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
    await page.goto(PAGE);
    await page.waitForFunction(() => !!window.PS_SHELL);
    await sleep(900);
    if (await page.locator('#ps-welcome-new').isVisible().catch(() => false)) {
        await page.click('#ps-welcome-new'); await sleep(300);
    }
    await page.evaluate(build);
    await sleep(1500);
    await page.locator('button[title=Statistics]:visible').first().click();
    await sleep(400);
    const tab = page.locator('[data-st-tab="pairs"]:visible').first();
    if (await tab.count()) { await tab.click(); await sleep(300); }
    const txt = await page.evaluate(() => Array.from(document.querySelectorAll('[data-st-pane]'))
        .filter(e => e.offsetWidth).map(e => e.innerText).join('\n').replace(/\s+/g, ' '));
    await ctx.close();
    return txt;
}
const pairsRow = t => (t.match(/A vs B .*?d = -?[\d.]+/) || [''])[0];
const distRow = t => (t.match(/All data \d+ [.\d]+ [<>= .\d]+ [a-z ,-]+/) || [''])[0].trim();
const rows = {};
for (const power of [0, 530, -550]) {
    const sc = 2 ** power;
    const a = controls.difference.a.map(v => v * sc), b = controls.difference.b.map(v => v * sc);
    const pairs = await panel(new Function(
        'const S = window.PS_SHELL; S.loadTable("t", ["G", "V"], ' +
        JSON.stringify(a.map(v => ['A', v]).concat(b.map(v => ['B', v]))) +
        ', { G: "nominal", V: "continuous" }); S.setModule("plotbuilder");' +
        'S.setRoles("plotbuilder", { xvar: "G", yvar: "V" }); S.setWorkspace("chart");'));
    const skewed = [-20, 18, -14, -20, -20, 40].map(v => v * sc);
    const dist = await panel(new Function(
        'const S = window.PS_SHELL; S.loadTable("d", ["V"], ' +
        JSON.stringify(skewed.map(v => [v])) +
        ', { V: "continuous" }); S.setModule("distplotbuilder");' +
        'S.setRoles("distplotbuilder", { var: "V" }); S.setWorkspace("chart");'));
    rows[power] = { pairs: pairsRow(pairs), dist: distRow(dist) };
}
ok(/Welch t t\(9\.\d+\) = -\d/.test(rows[0].pairs) && /right-skewed/.test(rows[0].dist),
   'control: unscaled Pairs row "' + rows[0].pairs + '", Distribution "' + rows[0].dist + '"');
for (const power of [530, -550]) {
    ok(rows[power].pairs === rows[0].pairs,
       '2^' + power + ': the Pairs row is the same ("' + rows[power].pairs + '")');
    ok(rows[power].dist === rows[0].dist,
       '2^' + power + ': W, p and the skew reading are the same ("' + rows[power].dist + '")');
}
ok(pageErrors.length === 0, 'no page errors ' + JSON.stringify(pageErrors.slice(0, 3)));
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
