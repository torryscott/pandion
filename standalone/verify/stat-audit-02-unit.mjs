// stat-audit-02-unit.mjs - the numerical findings of the Dec 2026 statistical
// audit (part 2, against build 9d758d5), checked on the functions themselves
// in Node. Each case fails on release/2026-12-04-next at 7e5d168 and passes
// with the fix. References are base R 4.3 (printed with %.17g):
//   STAT-04 Pearson r / p, slope, R^2, Welch and Student t, one-way and Welch
//           F are unchanged by y = 2^30 + x * 2^-22 (exactly reversible) and
//           by x * 1e80; they match R on the control.
//   STAT-05 a constant column gives no r, rho or tau (R: NA), and a constant
//           sample no Shapiro-Wilk W (R stops: all values identical).
//   STAT-06 Shapiro-Wilk W and p are unchanged by adding 2^50 to 1,000
//           integers, and a tiny upper tail is not returned as zero.
//   STAT-07 the exact Kendall p for a perfect 30-point ordering is 2/30! in
//           both directions (it was 0 for the increasing one).
//   STAT-08 the matrix's method-switch recompute keeps a pair whose values
//           are all near 1e-14 (rho .885714, p .033333 in R).
//   STAT-09 eigen2 gives perpendicular unit vectors at zero covariance and
//           with repeated eigenvalues, so a data ellipse has two axes.
//   STAT-02 normal-approximation p values (two proportions, Mann-Whitney)
//           match R to 1e-12, so a p of .050000119 is not shown as .049999981.
//   STAT-10 the grid footer's sum of 1e16, 1, -1e16 is 1 in every order.
//   STAT-11 the chi-square upper tail at 553.1268089329453 on 500 df is
//           .0500000000040 (R), not .0499999999965.
// Widget functions come from the SOURCE file: _gb2Stats by its literal
// (the stats-tail-check idiom) and the scatter / matrix helpers by brace
// matching (the catstride-unit idiom).
// Usage: node standalone/verify/stat-audit-02-unit.mjs   (from the repo root)

import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';

const ROOT = path.resolve(new URL('.', import.meta.url).pathname, '..', '..');
let pass = 0, fail = 0;
function ok(cond, label) {
    if (cond) { pass++; console.log('  ok  ' + label); }
    else { fail++; console.log('  FAIL ' + label); }
}
const near = (a, b, rel) => Math.abs(a - b) <= rel * Math.max(Math.abs(a), Math.abs(b), 1e-300);

// ---- load ps-stat (standalone numeric core) ----
const ctx = { window: {}, Math, console };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'standalone/js/ps-stat.js'), 'utf8'), ctx);
const P = ctx.window.PSStat;

// ---- load the widget's _gb2Stats and nested helpers ----
const wsrc = fs.readFileSync(path.join(ROOT, 'inst/widget/graphbuilder2.js'), 'utf8');
const s0 = wsrc.indexOf('    var _gb2Stats = {'), s1 = wsrc.indexOf('\n    };', s0);
function fnText(name) {
    const at = wsrc.indexOf('function ' + name + '(');
    if (at < 0) throw new Error('missing ' + name);
    let i = wsrc.indexOf('{', at), depth = 0;
    for (; i < wsrc.length; i++) {
        if (wsrc[i] === '{') depth++;
        else if (wsrc[i] === '}' && --depth === 0) break;
    }
    return wsrc.slice(at, i + 1);
}
const helperNames = ['_pnorm', '_xyRankArr', '_xyIsConstant', '_xyCentered', '_xyPearsonR',
    '_kendallExactP', '_gb2SpearDist', '_gb2PRho', '_xyCorrClient'];
const present = helperNames.filter(n => wsrc.indexOf('function ' + n + '(') >= 0);
const W = new Function('window', wsrc.slice(s0, s1 + 7) + '\n' +
    present.map(fnText).join('\n') +
    '\nreturn { S: _gb2Stats, corr: _xyCorrClient, kendallExactP: _kendallExactP };')({});
const WS = W.S;
// The matrix recompute's eligibility test, extracted from _corrComputeCellsClient.
const cc = fnText('_corrComputeCellsClient');
const sdOkText = cc.slice(cc.indexOf('function sdOk('), cc.indexOf('var out = []', cc.indexOf('function sdOk(')));
const sdOk = new Function(sdOkText + '\nreturn sdOk;')();

// ===== STAT-04: origin and units =====
{
    const x = [1, 2, 3, 4, 5, 6], y = [3, 1, 2, 0, -1, 2];
    const T = v => v.map(a => 2 ** 30 + a * 2 ** -22);
    const back = v => T(v).map(a => (a - 2 ** 30) * 2 ** 22);
    ok(JSON.stringify(back(x)) === JSON.stringify(x) && JSON.stringify(back(y)) === JSON.stringify(y),
        'STAT-04: the 2^30 + x * 2^-22 transform is exactly reversible');
    const R = { r: -0.4720774754816659, p: 0.34448670547402971, slope: -0.37142857142857161, r2: 0.2228571428571427 };
    for (const [lab, xs, ys, slopeScale] of [['control', x, y, 1], ['shifted', T(x), T(y), 1],
                                             ['x 1e80', x.map(a => a * 1e80), y.map(a => a * 1e80), 1]]) {
        const t = P.pearsonTest(xs, ys), l = P.linReg(xs, ys);
        ok(t && near(t.r, R.r, 1e-12) && near(t.p, R.p, 1e-9),
            'STAT-04 ps-stat Pearson ' + lab + ': r ' + (t && t.r) + ', p ' + (t && t.p) + ' (R ' + R.r + ', ' + R.p + ')');
        ok(l && near(l.slope * slopeScale, R.slope, 1e-12) && near(l.r2, R.r2, 1e-12),
            'STAT-04 ps-stat slope / R^2 ' + lab + ': ' + (l && l.slope) + ' / ' + (l && l.r2));
        const c = W.corr(xs, ys, 'pearson');
        ok(c && near(c.r, R.r, 1e-12) && near(c.p, R.p, 1e-9), 'STAT-04 Scatter client Pearson ' + lab + ': r ' + (c && c.r));
    }
    const g1 = [3, 5, 4, 6, 8, 5], g2 = [6, 7, 9, 5, 8, 9];
    const RW = { t: -2.2360679774997894, p: 0.04940449598611036 }, RS = { t: -2.2360679774997894, p: 0.04933219563992175 };
    for (const [lab, a, b] of [['control', g1, g2], ['shifted', T(g1), T(g2)], ['x 1e80', g1.map(v => v * 1e80), g2.map(v => v * 1e80)]]) {
        const w = WS.welchT(a, b), s = WS.studentT(a, b);
        ok(w && near(w.t, RW.t, 1e-12) && near(w.p, RW.p, 1e-9), 'STAT-04 Welch t ' + lab + ': t ' + (w && w.t) + ', p ' + (w && w.p) + ' (R ' + RW.t + ', ' + RW.p + ')');
        ok(s && near(s.t, RS.t, 1e-12) && near(s.p, RS.p, 1e-9), 'STAT-04 Student t ' + lab + ': t ' + (s && s.t));
        const f = WS.oneWayANOVA([a, b]), fw = WS.welchANOVA([a, b]);
        ok(f && near(f.F, 5, 1e-12) && fw && near(fw.F, 5, 1e-12), 'STAT-04 one-way and Welch F ' + lab + ': ' + (f && f.F) + ', ' + (fw && fw.F) + ' (R 5, 5)');
    }
    const w0 = WS.welchT(T(g1), T(g2));
    ok(w0 && Math.abs((w0.m1 - 2 ** 30) - 31 / 6 * 2 ** -22) <= 2 ** -22 && Math.abs((w0.m2 - 2 ** 30) - 44 / 6 * 2 ** -22) <= 2 ** -22,
        'STAT-04 Welch reports the group means in the data\'s own units, to the nearest representable value');
}

// ===== STAT-05: constant columns =====
{
    const c1 = Array(6).fill(0.1), c2 = Array(6).fill(0.2), v = [1, 2, 3, 4, 5, 6];
    ok(P.pearsonTest(c1, c2) === null, 'STAT-05 ps-stat: two constant columns give no Pearson r (was r = 1, p = 0)');
    ok(P.spearmanTest(c1, v) === null && P.kendallTest(c1, v) === null, 'STAT-05 ps-stat: a constant X gives no rho or tau (tau was 0, p = 1)');
    for (const m of ['pearson', 'spearman', 'kendall'])
        ok(W.corr(c1, c2, m) === null && W.corr([1, 1, 1, 1, 1, 1], v, m) === null, 'STAT-05 Scatter client ' + m + ': constant columns give nothing');
    ok(P.shapiroWilk(c1) === null && P.shapiroWilk([7, 7, 7, 7, 7, 7]) === null, 'STAT-05: Shapiro-Wilk on a constant sample (decimal and integer) is not computed');
    ok(P.sdSample(c1) === 0 && WS.variance(c1) === 0 && WS.mean(c1) === 0.1, 'STAT-05: a constant sample keeps mean 0.1 and SD 0');
}

// ===== STAT-06: Shapiro-Wilk under a change of origin =====
{
    const xs = [];
    for (let i = 1; i <= 1000; i++) {
        // the same integers in R: round(500 + 100*qnorm((i-0.5)/1000) + 30*sin(i))
        xs.push(Math.round(500 + 100 * P.qnorm((i - 0.5) / 1000) + 30 * Math.sin(i)));
    }
    const a = P.shapiroWilk(xs), b = P.shapiroWilk(xs.map(v => v + 2 ** 50));
    ok(a && near(a.w, 0.99966841628687564, 1e-9) && near(a.p, 0.99994671834083937, 1e-6), 'STAT-06 control W ' + (a && a.w) + ', p ' + (a && a.p) + ' (R .999668, .999947)');
    ok(b && a && Math.abs(b.w - a.w) < 1e-12 && Math.abs(b.p - a.p) < 1e-9, 'STAT-06 + 2^50: W ' + (b && b.w) + ', p ' + (b && b.p) + ' (unchanged)');
    const skew = []; for (let i = 1; i <= 200; i++) skew.push(Math.exp(P.qnorm((i - 0.5) / 200) * 2));
    const e = P.shapiroWilk(skew);
    ok(e && e.p > 0 && e.p < 1e-15, 'STAT-06: a far upper tail is a tiny positive p, not 0 (' + (e && e.p) + ')');
}

// ===== STAT-07: exact Kendall in both directions =====
{
    const a = [...Array(30).keys()], want = 7.5399752576318121e-33;
    const up = P.kendallTest(a, a), dn = P.kendallTest(a, a.map(v => -v));
    ok(up && near(up.p, want, 1e-9) && dn && near(dn.p, want, 1e-9), 'STAT-07 ps-stat: p = 2/30! both ways (' + (up && up.p) + ', ' + (dn && dn.p) + ')');
    const wu = W.corr(a, a, 'kendall'), wd = W.corr(a, a.map(v => -v), 'kendall');
    ok(wu && near(wu.p, want, 1e-9) && wd && near(wd.p, want, 1e-9), 'STAT-07 Scatter client: p = 2/30! both ways (' + (wu && wu.p) + ', ' + (wd && wd.p) + ')');
    // One inversion at n = 10, and the cutoff either side of the middle: the
    // two tails of the symmetric distribution sum to 1 + P(T = q).
    let allSym = true;
    for (const n of [5, 10, 20, 49]) {
        const T0 = n * (n - 1) / 2;
        for (let q = 0; q <= T0; q++) {
            const lo = W.kendallExactP(q, n), hi = W.kendallExactP(T0 - q, n);
            if (Math.abs(lo - hi) > 1e-12) { allSym = false; break; }
        }
    }
    ok(allSym, 'STAT-07: the exact p is symmetric in q and T0 - q for n = 5, 10, 20, 49');
}

// ===== STAT-08: tiny units survive the method switch =====
{
    const xt = [1, 2, 3, 4, 5, 6].map(v => v * 1e-14), yt = [1, 3, 2, 5, 4, 6].map(v => v * 1e-14);
    ok(sdOk(xt) && sdOk(yt) && !sdOk([0.1, 0.1, 0.1]), 'STAT-08: the recompute keeps values near 1e-14 and still drops a constant column');
    const r = W.corr(xt, yt, 'spearman');
    ok(r && near(r.r, 0.88571428571428579, 1e-12) && near(r.p, 0.033333333333333333, 1e-9), 'STAT-08: Spearman rho ' + (r && r.r) + ', p ' + (r && r.p) + ' (R .885714, .033333)');
}

// ===== STAT-09: ellipse axes =====
{
    const perp = e => Math.abs(e.vectors[0][0] * e.vectors[1][0] + e.vectors[0][1] * e.vectors[1][1]) < 1e-12 &&
        e.vectors.every(v => Math.abs(Math.hypot(v[0], v[1]) - 1) < 1e-12);
    const cv = P.cov2([1, -1, 0, 0], [0, 0, 1, -1]);
    const e1 = P.eigen2(cv.sxx, cv.sxy, cv.syy);
    ok(near(cv.sxx, 2 / 3, 1e-12) && near(cv.syy, 2 / 3, 1e-12) && cv.sxy === 0 && perp(e1), 'STAT-09: (+-1, 0), (0, +-1) has two perpendicular axes ' + JSON.stringify(e1.vectors));
    const e2 = P.eigen2(1, 0, 3), e3 = P.eigen2(3, 0, 1), e4 = P.eigen2(2, 0.5, 1), e5 = P.eigen2(1, -0.5, 2);
    ok(perp(e2) && perp(e3) && perp(e4) && perp(e5), 'STAT-09: unequal variances and tilted cases stay perpendicular');
    // Each vector is an eigenvector of its value.
    const isEig = (a, b, c, e) => e.vectors.every((v, k) => Math.hypot(a * v[0] + b * v[1] - e.values[k] * v[0], b * v[0] + c * v[1] - e.values[k] * v[1]) < 1e-12);
    ok(isEig(1, 0, 3, e2) && isEig(3, 0, 1, e3) && isEig(2, 0.5, 1, e4) && isEig(1, -0.5, 2, e5), 'STAT-09: A v = lambda v for every axis');
}

// ===== STAT-02: normal tails near .05 =====
{
    const pr = WS.twoPropZ(64, 117, 73, 170);
    ok(pr && near(pr.p, 0.050000118963056561, 1e-11), 'STAT-02 two proportions: p ' + (pr && pr.p) + ' (R .050000118963; was .049999981)');
    const a = [1, 2, 2, 3, 4, 4, 5, 6, 7, 7, 8, 9, 10, 10, 11, 12], b = [5, 6, 6, 7, 8, 9, 9, 10, 11, 12, 12, 13, 14, 15, 15, 16, 17];
    const mw = WS.mannWhitneyU(a, b);
    ok(mw && near(mw.p, 0.0030740501062140706, 1e-11), 'STAT-02 Mann-Whitney normal approximation: p ' + (mw && mw.p) + ' (R .00307405010621)');
    ok(near(WS._zTailP(1.959963984540054, 'two'), 0.05, 1e-14), 'STAT-02: the two-sided tail at z = 1.959964 is .05 to 14 digits');
}

// ===== STAT-10: grid footer sum =====
{
    const shell = fs.readFileSync(path.join(ROOT, 'standalone/js/ps-shell.js'), 'utf8');
    const at = shell.indexOf('function gridSelectionStats(');
    let i = shell.indexOf('{', at), depth = 0;
    for (; i < shell.length; i++) { if (shell[i] === '{') depth++; else if (shell[i] === '}' && --depth === 0) break; }
    const body = shell.slice(at, i + 1);
    const make = vals => new Function('PROJECT', 'gridSelectionRect', body + '\nreturn gridSelectionStats();')(
        { table: { columns: { A: vals } } }, () => ({ r0: 0, r1: vals.length - 1, cols: ['A'] }));
    const orders = [[1e16, 1, -1e16], [1e16, -1e16, 1], [1, 1e16, -1e16], [1, -1e16, 1e16], [-1e16, 1, 1e16], [-1e16, 1e16, 1]];
    const sums = orders.map(o => make(o).sum), means = orders.map(o => make(o).mean);
    ok(sums.every(s => s === 1) && means.every(m => near(m, 1 / 3, 1e-15)), 'STAT-10: sum 1 and mean .3333 in all six orders (' + sums.join(', ') + ')');
    const neg = make([-1e16, -1, 1e16]), blank = make([1e16, '', 1, null, -1e16]);
    ok(neg.sum === -1 && blank.sum === 1 && blank.n === 3, 'STAT-10: negative unit and blank cells (' + neg.sum + ', ' + blank.sum + ')');
}

// ===== STAT-11: chi-square tail at high df =====
{
    const R = 0.050000000003999429;
    const a = P.chisqUpperP(553.1268089329453, 500), b = WS.chiSqSurvival(553.1268089329453, 500);
    ok(near(a, R, 1e-12) && near(b, R, 1e-12), 'STAT-11: Q(553.1268, 500 df) = ' + a + ' / ' + b + ' (R ' + R + ')');
    // log Gamma against values R prints with %.17g
    const lg = { 0.5: 0.57236494292470008, 2.5: 0.28468287047291918, 10: 12.801827480081469, 250: 1128.5237708729908, 2500: 17057.121976001839 };
    const worst = Math.max(...Object.entries(lg).map(([x, v]) => Math.abs(P.logGamma(+x) - v) / Math.abs(v)),
                           ...Object.entries(lg).map(([x, v]) => Math.abs(WS._logGamma(+x) - v) / Math.abs(v)));
    ok(worst < 1e-14, 'STAT-11: log Gamma matches R to ' + worst.toExponential(1) + ' relative');
}

// ===== Audit part 4 =====
// STAT-04 extension: Student's interval and the effect sizes follow the
// mean difference measured from the common origin.
{
    const g1 = [1, 2, 3, 3, 4, 5], g2 = [2, 3, 4, 5, 4, 7];
    const T = v => v.map(a => 2 ** 30 + a * 2 ** -22);
    const a = WS.studentT(g2, g1), b = WS.studentT(T(g2), T(g1));
    ok(a && b && Math.abs(b.diff * 2 ** 22 - a.diff) < 1e-12 && Math.abs(b.t - a.t) < 1e-12 && Math.abs(b.p - a.p) < 1e-12,
        'STAT-04 (part 4): Student t, p and mean difference are the same after 2^30 + x * 2^-22 (t ' + (b && b.t) + ')');
    const d0 = WS.cohensD(g2, g1), d1 = WS.cohensD(T(g2), T(g1)), da = WS.cohensDAvg(T(g2), T(g1)), da0 = WS.cohensDAvg(g2, g1);
    ok(Math.abs(d1 - d0) < 1e-12 && Math.abs(da - da0) < 1e-12, 'STAT-04 (part 4): Cohen d and the Welch-row d are unchanged (' + d0 + ', ' + d1 + ')');
}
// STAT-10 extension: computed columns.
{
    const fctx = { window: {}, Math, console };
    vm.createContext(fctx);
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'standalone/js/ps-formula.js'), 'utf8'), fctx);
    const F = fctx.window.PSFormula;
    const cols = { A: [1e16, 1, 1], B: [1, 1e16, -1e16], C: [-1e16, -1e16, 1e16],
                   D: [2 ** 30 + 5 * 2 ** -22, 2 ** 30 + 4 * 2 ** -22, 2 ** 30 + 5 * 2 ** -22] };
    const run = f => { const c = F.compile(f, Object.keys(cols)); return c.ok ? c.run(cols, 3) : c.error; };
    const sum = run('SUM(A,B,C)'), mean = run('MEAN(A,B,C)');
    ok(sum.every(v => v === 1) && mean.every(v => Math.abs(v - 1 / 3) < 1e-15), 'STAT-10 (part 4): SUM and MEAN of 1e16, 1, -1e16 are 1 and 1/3 in every order (' + sum + ')');
    const vs = run('VSUM(B)'), vm2 = run('VMEAN(B)');
    ok(vs[0] === 1 && Math.abs(vm2[0] - 1 / 3) < 1e-15, 'STAT-10 (part 4): VSUM and VMEAN (' + vs[0] + ', ' + vm2[0] + ')');
    const sd = run('VSD(D)')[0] * 2 ** 22;
    ok(Math.abs(sd - 0.57735026918962573) < 1e-12, 'STAT-10 (part 4): VSD of 2^30 + {5, 4, 5} * 2^-22 is 0.57735 units, as R (' + sd + ')');
}
// STAT-18: the density keeps its shape at 1e-12.
{
    const K = new Function(fnText('_computeKDEUncached') + '\nreturn _computeKDEUncached;')();
    const x = [0, 1, 1, 2, 3, 4, 4, 6, 10, 16];
    let worst = 0, posOk = true;
    for (const kern of ['gaussian', 'epanechnikov', 'rectangular', 'triangular']) {
        for (const trim of [true, false]) {
            const a = K(x, 1, trim, kern), b = K(x.map(v => v * 1e-12), 1, trim, kern);
            if (a.points.filter(p => p.d > 0).length !== b.points.filter(p => p.d > 0).length) posOk = false;
            for (let i = 0; i < a.points.length; i++) {
                worst = Math.max(worst, Math.abs(b.points[i].v * 1e12 - a.points[i].v) / 16,
                                        Math.abs(b.points[i].d * 1e-12 - a.points[i].d) / a.maxD);
            }
        }
    }
    ok(posOk && worst < 1e-9, 'STAT-18: four kernels, trimmed or not, give the same curve at 1e-12 scale (worst ' + worst.toExponential(1) + ')');
}

console.log((fail === 0 ? 'STAT AUDIT 02 UNIT PASS' : 'STAT AUDIT 02 UNIT FAIL') + ' (' + pass + ' ok, ' + fail + ' failing)');
process.exit(fail === 0 ? 0 : 1);
