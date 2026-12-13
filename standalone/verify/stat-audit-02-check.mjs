// stat-audit-02-check.mjs - the Dec 2026 statistical audit (parts 2 and 3) findings
// that need the running app. The numerical cases are in
// stat-audit-02-unit.mjs. Each case fails on release/2026-12-04-next at
// 7e5d168 and passes with the fix:
//   STAT-01 Undo 2.2 s after picking Spearman in a correlation matrix puts
//           Pearson's r = .68 back in the cells, the chart and the SVG (the
//           4 s method guard kept Spearman's .94 there);
//   STAT-03 the first Reliability view after reversing an item is the new
//           alpha or says it is updating, never the old alpha with the new
//           reversal mark and stale warnings;
//   STAT-05 Scatter gives no r and p for two constant columns; Distribution
//           says a constant sample has no shape to test (decimal and integer
//           alike) and shows no skewness or kurtosis;
//   STAT-08 switching a matrix of values near 1e-14 to Spearman keeps the
//           pair (rho .885714, p .033333 in R);
//   STAT-09 the 95% data ellipse for (+-1, 0), (0, +-1) is a circle in data
//           units, with height as well as width in the exported SVG.
// Part 3 (the same build):
//   STAT-12 Repeated Measures with one complete pair runs no test (it ran
//           Welch on overlapping samples, p = .008); two pairs give R's
//           paired t, p = .156; no pair is explained, not tested as Welch;
//   STAT-16 a rank comparison that cannot run (all values tied) stays listed
//           with its reason, also when no other pair is left;
//   STAT-13 a numeric ordinal item keeps its declared 1-5 scale when nobody
//           chose 1, so reversed B has mean 3.33 (6 - x), not 4.33;
//   STAT-14 alpha is withheld, with the reason, when every total is equal;
//   STAT-15 reflected codes join the scale at 1e-11 as they do at 1.
// Usage: node standalone/verify/stat-audit-02-check.mjs

import { createRequire } from 'node:module';
import path from 'node:path';

function loadPlaywright() {
    const bases = [];
    if (process.env.GB2_NODE_BASE) bases.push(process.env.GB2_NODE_BASE);
    bases.push(process.cwd(), new URL('.', import.meta.url).pathname, '/private/tmp', '/tmp');
    for (const b of bases) {
        try { return createRequire(path.join(b, 'x.js'))('playwright'); }
        catch { /* try the next shared dependency location */ }
    }
    console.error('playwright not found; cd /tmp && npm i playwright');
    process.exit(2);
}
const { chromium } = loadPlaywright();
const HERE = new URL('.', import.meta.url).pathname;
const PAGE = 'file://' + (process.env.PS_PAGE ? path.resolve(process.env.PS_PAGE) : path.resolve(HERE, '..', 'index.html'));
let pass = 0, fail = 0;
function ok(cond, label) {
    if (cond) { pass++; console.log('  ok  ' + label); }
    else { fail++; console.log('  FAIL ' + label); }
}

const browser = await chromium.launch();
const pageErrors = [];
async function boot() {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const page = await ctx.newPage();
    page.on('pageerror', e => pageErrors.push(String(e)));
    await page.addInitScript(() => { try { localStorage.clear(); localStorage.setItem('psstandalone.coach.clickToEdit.v1', '1'); sessionStorage.clear(); } catch (e) {} });
    await page.goto(PAGE); await page.waitForTimeout(900);
    if (await page.locator('#ps-welcome').isVisible().catch(() => false)) {
        try { await page.locator('#ps-welcome-blank, #ps-welcome-close').first().click({ timeout: 1500 }); } catch (e) {}
        await page.waitForTimeout(300);
    }
    await page.addScriptTag({ content: HELPERS });
    return { ctx, page };
}

const HELPERS = `
  window.__sa = {
    s: ms => new Promise(r => setTimeout(r, ms)),
    click(el) {
      el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
      el.click();
    },
    async openStats(tab) {
      if (!document.querySelector('[data-st-pane]')) {
        const btn = document.querySelector('.graphbuilder2-host button[title="Statistics"]');
        if (btn) { window.__sa.click(btn); await window.__sa.s(800); }
      }
      if (tab) {
        const t = document.querySelector('[data-st-tab="' + tab + '"]');
        if (t) { window.__sa.click(t); await window.__sa.s(250); }
      }
      return !!(document.querySelector('[data-st-pane]') || window.__sa.methodSelect());
    },
    methodSelect() {
      return [...document.querySelectorAll('.graphbuilder2-host select')]
        .find(el => [...el.options].some(o => o.value === 'spearman'));
    },
    pick(meth) {
      const sel = window.__sa.methodSelect();
      sel.value = meth; sel.dispatchEvent(new Event('change', { bubbles: true }));
    },
    pair() {
      const d = window.gb2_undo.getData();
      const c = (d.corrCells || []).find(c => c.a !== c.b) || {};
      return { method: d.corrMethod, r: c.r, p: c.p };
    },
    svg() {
      const host = document.querySelector('.graphbuilder2-host');
      try { return host && host.__gb2_serializeSvg ? String(host.__gb2_serializeSvg()) : ''; } catch (e) { return ''; }
    },
    pane(name) {
      const p = document.querySelector('[data-st-pane="' + name + '"]') || document.querySelector('[data-st-pane]');
      return p ? p.innerText : '';
    }
  };`;

// ---- STAT-01: Undo inside the method guard's window ----
{
    const { ctx, page } = await boot();
    const r = await page.evaluate(async () => {
        const O = window.__sa, S = window.PS_SHELL;
        const A = [1, 2, 3, 4, 5, 6], B = [1, 2, 3, 5, 4, 100];
        S.loadTable('switch', ['A', 'B'], A.map((v, i) => [v, B[i]]), { A: 'continuous', B: 'continuous' });
        S.setModule('corrplotbuilder'); S.setRoles('corrplotbuilder', { vars: ['A', 'B'] });
        await O.s(1400);
        if (!(await O.openStats())) return { error: 'no Statistics panel' };
        await O.s(300);
        if (!O.methodSelect()) return { error: 'no method select' };
        // A method change first, past its 4 s window, so the method key is
        // on the undo stack (the first change of a chart's method is not
        // undoable in the standalone yet: a separate, known issue).
        O.pick('kendall'); await O.s(4500);
        O.pick('pearson'); await O.s(4500);
        const before = O.pair();
        O.pick('spearman');
        await O.s(2200);
        const picked = O.pair();
        const undo = document.querySelector('.graphbuilder2-host button[aria-label="Undo"]');
        if (!undo || undo.disabled) return { error: 'Undo not available', before, picked };
        O.click(undo);
        await O.s(400);
        const soon = O.pair(), svgSoon = O.svg();
        await O.s(4400);                       // 7 s after the pick
        const late = O.pair(), svgLate = O.svg();
        const sel = O.methodSelect();
        return { before, picked, soon, late, selLate: sel ? sel.value : null,
                 soon94: /0?\.94\b/.test(svgSoon), late94: /0?\.94\b/.test(svgLate), late68: /0?\.68\b/.test(svgLate) };
    });
    if (r.error) ok(false, 'STAT-01: ' + r.error + ' ' + JSON.stringify(r));
    else {
        ok(r.picked.method === 'spearman' && Math.abs(r.picked.r - 0.942857) < 1e-5, 'STAT-01: Spearman is picked, rho .943 (' + JSON.stringify(r.picked) + ')');
        ok(r.soon.method === 'pearson' && Math.abs(r.soon.r - 0.678518) < 1e-5 && Math.abs(r.soon.p - 0.138414) < 1e-5,
            'STAT-01: just after Undo the cells are Pearson r .678518, p .138414 (' + JSON.stringify(r.soon) + ')');
        ok(!r.soon94, 'STAT-01: and the SVG right after Undo carries no .94');
        ok(r.late.method === 'pearson' && Math.abs(r.late.r - 0.678518) < 1e-5 && r.selLate === 'pearson',
            'STAT-01: at 7 s the setting, the select and the cells all say Pearson (' + JSON.stringify(r.late) + ', select ' + r.selLate + ')');
        ok(!r.late94 && r.late68, 'STAT-01: the SVG at 7 s shows .68 and not .94');
    }
    await ctx.close();
}

// ---- STAT-03: Reliability right after a reversal ----
{
    const { ctx, page } = await boot();
    await page.evaluate(async () => {
        const O = window.__sa, S = window.PS_SHELL;
        // B runs against A and C; reversed, all three agree (alpha high).
        const A = [1, 2, 3, 4, 5, 2, 4, 3], B = [5, 4, 3, 2, 1, 4, 2, 3], C = [1, 2, 3, 5, 5, 2, 4, 3];
        S.loadTable('rel', ['A', 'B', 'C'], A.map((v, i) => [v, B[i], C[i]]), { A: 'continuous', B: 'continuous', C: 'continuous' });
        S.chart().options.likertplotbuilder = { graphType: 'likertdiverging' };
        S.setRoles('likertplotbuilder', { items: ['A', 'B', 'C'] });
        S.setModule('likertplotbuilder');
        await O.s(1600);
    });
    const alphaNow = () => page.evaluate(async () => {
        const O = window.__sa;
        await O.openStats('alpha');
        const d = window.gb2_undo.getData();
        const txt = O.pane('alpha');
        const m = txt.match(/(?:α|alpha)[^\n]*\n?\s*(−|-)?\s*(\d*\.\d+)/i);
        return { txt: txt.slice(0, 400), rev: (d.likertReverseItems || []).slice(),
                 pending: !!document.querySelector('[data-role="st-alpha-pending"]'),
                 neg: !!document.querySelector('[data-role="st-alpha-neg"]'),
                 alpha: d.likertAlpha ? d.likertAlpha.alpha : null };
    });
    const start = await page.evaluate(() => {
        const d = window.gb2_undo.getData();
        const ir = (d.likertAlpha && d.likertAlpha.itemRest) || [];
        return { alpha: d.likertAlpha ? d.likertAlpha.alpha : null, neg: ir.some(e => e && e.r < 0) };
    });
    const lab = page.locator('#psroot [data-role="likert-item-label"]').nth(1);
    await lab.click({ force: true }); await page.waitForTimeout(400);
    const cb = page.locator('[data-field="tx-lk-reverse"], [data-field="lki-reverse"]').first();
    if (!(await cb.count())) ok(false, 'STAT-03: no reverse checkbox');
    else {
        await cb.click({ force: true });
        const first = await alphaNow();
        await page.waitForTimeout(3500);
        const settled = await alphaNow();
        ok(start.alpha < 0 && start.neg, 'STAT-03: before reversing, alpha is negative with a warning (' + start.alpha + ')');
        ok(settled.rev.includes('B') && settled.alpha > 0.8 && !settled.neg && !settled.pending,
            'STAT-03: settled, B is reversed and alpha is ' + settled.alpha + ' with no warning');
        const firstShowsOld = !first.pending && first.alpha === start.alpha;
        ok(first.rev.includes('B') && !firstShowsOld && !first.neg,
            'STAT-03: the first view after the reversal shows ' + (first.pending ? '"updating"' : 'alpha ' + first.alpha) +
            ', not the old ' + start.alpha + ' with its warning');
    }
    await ctx.close();
}

// ---- STAT-05: constant columns in Scatter and Distribution ----
{
    const { ctx, page } = await boot();
    const r = await page.evaluate(async () => {
        const O = window.__sa, S = window.PS_SHELL, out = {};
        const rows = [0, 1, 2, 3, 4, 5].map(() => [0.1, 0.2]);
        S.loadTable('constboth', ['A', 'B'], rows, { A: 'continuous', B: 'continuous' });
        S.setModule('xyplotbuilder'); S.setRoles('xyplotbuilder', { xvar: 'A', yvar: 'B' });
        await O.s(1400);
        const p = S.buildPayload();
        out.scatterStats = (p.xyStats || []).map(e => ({ r: e.r, p: e.p }));
        out.svgR1 = /r\s*=\s*1\.00/.test(O.svg());
        for (const [name, v] of [['decimal', 0.1], ['integer', 7]]) {
            S.loadTable('const' + name, ['A'], [0, 1, 2, 3, 4, 5].map(() => [v]), { A: 'continuous' });
            S.setModule('distplotbuilder'); S.setRoles('distplotbuilder', { var: 'A' });
            await O.s(1400);
            await O.openStats();
            const panel = (document.querySelector('[data-st-pane]') || {}).closest ? document.querySelector('[data-st-pane]').closest('div').parentElement.innerText : '';
            const all = [...document.querySelectorAll('[data-st-pane]')].map(e => e.innerText).join('\n');
            out[name] = { equal: /all values are equal/i.test(all), needs: /needs 3/i.test(all),
                          skewed: /right-skewed|left-skewed/i.test(all), W: /\bW\s*=\s*\.167|0\.167/.test(all),
                          text: all.slice(0, 600) };
        }
        return out;
    });
    ok(r.scatterStats.length === 0 && !r.svgR1, 'STAT-05: Scatter of two constant columns has no r or p (' + JSON.stringify(r.scatterStats) + ')');
    for (const name of ['decimal', 'integer']) {
        const x = r[name];
        ok(x.equal && !x.needs && !x.skewed && !x.W, 'STAT-05 Distribution ' + name + ' constant: "all values are equal", no W, no skew label' +
            (x.equal && !x.needs ? '' : ' -- ' + JSON.stringify(x.text)));
    }
    await ctx.close();
}

// ---- STAT-08: tiny units survive the method switch ----
{
    const { ctx, page } = await boot();
    const r = await page.evaluate(async () => {
        const O = window.__sa, S = window.PS_SHELL;
        const A = [1, 2, 3, 4, 5, 6].map(v => v * 1e-14), B = [1, 3, 2, 5, 4, 6].map(v => v * 1e-14);
        S.loadTable('tiny', ['A', 'B'], A.map((v, i) => [v, B[i]]), { A: 'continuous', B: 'continuous' });
        S.setModule('corrplotbuilder'); S.setRoles('corrplotbuilder', { vars: ['A', 'B'] });
        await O.s(1400);
        if (!(await O.openStats()) || !O.methodSelect()) return { error: 'no method select' };
        const pearson = O.pair();
        O.pick('spearman');
        await O.s(150);
        const first = O.pair();
        await O.s(4400);
        const settled = O.pair();
        return { pearson, first, settled };
    });
    if (r.error) ok(false, 'STAT-08: ' + r.error);
    else {
        ok(Math.abs(r.pearson.r - 0.88571428571428568) < 1e-9, 'STAT-08: Pearson r .885714 first (' + JSON.stringify(r.pearson) + ')');
        ok(r.first.method === 'spearman' && Math.abs(r.first.r - 0.885714285714) < 1e-9 && Math.abs(r.first.p - 0.0333333333) < 1e-8,
            'STAT-08: right after the switch, rho .885714 and p .033333 (' + JSON.stringify(r.first) + ')');
        ok(Math.abs(r.settled.r - 0.885714285714) < 1e-9 && Math.abs(r.settled.p - 0.0333333333) < 1e-8,
            'STAT-08: and once settled (' + JSON.stringify(r.settled) + ')');
    }
    await ctx.close();
}

// ---- STAT-09: zero-covariance data ellipse ----
{
    const { ctx, page } = await boot();
    const r = await page.evaluate(async () => {
        const O = window.__sa, S = window.PS_SHELL, out = {};
        for (const [name, X, Y] of [['circle', [1, -1, 0, 0], [0, 0, 1, -1]],
                                    ['unequal', [2, -2, 0, 0], [0, 0, 1, -1]],
                                    ['tilted', [1, 2, 3, 4], [1, 3, 2, 4]]]) {
            S.loadTable(name, ['x', 'y'], X.map((v, i) => [v, Y[i]]), { x: 'continuous', y: 'continuous' });
            S.setModule('xyplotbuilder'); S.setRoles('xyplotbuilder', { xvar: 'x', yvar: 'y' });
            await O.s(1200);
            window.setOption('xyShowEllipse', true);
            await O.s(1600);
            const d = window.gb2_undo.getData();
            const e = d.xyEllipses && d.xyEllipses[0];
            const pts = e ? e.points : [];
            const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
            const doc = new DOMParser().parseFromString(O.svg(), 'image/svg+xml');
            const el = doc.querySelector('[data-role*="ellipse"]');
            const dAttr = el ? (el.getAttribute('d') || el.getAttribute('points') || '') : '';
            const nums = (dAttr.match(/-?\d*\.?\d+(e-?\d+)?/gi) || []).map(Number);
            const sy = nums.filter((_, i) => i % 2 === 1);
            out[name] = { w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys), n: pts.length,
                          svgH: sy.length ? Math.max(...sy) - Math.min(...sy) : null, role: el ? el.getAttribute('data-role') : null };
        }
        return out;
    });
    const chi = -2 * Math.log(0.05), rad = Math.sqrt(chi * 2 / 3);
    ok(r.circle.n >= 50 && Math.abs(r.circle.w - 2 * rad) < 1e-3 * rad && Math.abs(r.circle.h - 2 * rad) < 1e-3 * rad,
        'STAT-09: the zero-covariance ellipse is a circle of radius ' + rad.toFixed(4) + ' (width ' + r.circle.w + ', height ' + r.circle.h + ')');
    ok(r.circle.svgH === null || r.circle.svgH > 5, 'STAT-09: its SVG outline has height (' + r.circle.svgH + ' px, ' + r.circle.role + ')');
    ok(r.unequal.h > 0.1 && r.unequal.w > r.unequal.h, 'STAT-09: unequal variances give a flat ellipse, not a line (w ' + r.unequal.w + ', h ' + r.unequal.h + ')');
    ok(r.tilted.h > 0.1 && r.tilted.w > 0.1, 'STAT-09: the tilted control keeps its height');
    await ctx.close();
}

// ======== Audit part 3 (STAT-12 to STAT-16) ========

// ---- STAT-12: one matched person is not an independent test ----
{
    const { ctx, page } = await boot();
    const r = await page.evaluate(async () => {
        const O = window.__sa, S = window.PS_SHELL, out = {};
        const files = {
            onepair: [[1, 6], [2, null], [3, null], [null, 5], [null, 7]],
            matched: [[1, 6], [2, 5], [3, null], [null, 7]],
            nooverlap: [[1, null], [2, null], [3, null], [null, 6], [null, 5], [null, 7]]
        };
        for (const name of Object.keys(files)) {
            S.loadTable(name, ['A', 'B'], files[name], { A: 'continuous', B: 'continuous' });
            S.setModule('rmplotbuilder'); S.setRoles('rmplotbuilder', { measures: ['A', 'B'] });
            await O.s(1500);
            await O.openStats('pairs');
            const pane = document.querySelector('[data-st-pane="pairs"]') || document.querySelector('[data-st-pane]');
            const txt = pane ? pane.innerText : '';
            out[name] = { txt: txt.slice(0, 500),
                          unavailable: [...document.querySelectorAll('[data-cmp-unavailable]')].map(e => e.innerText),
                          has008: /\.008\b/.test(txt), has156: /\.156\b/.test(txt), welch: /Welch/i.test(txt) };
        }
        return out;
    });
    ok(!r.onepair.has008 && r.onepair.unavailable.length === 1 && /fewer than two subjects/i.test(r.onepair.unavailable[0]),
        'STAT-12: one complete pair gives no test, listed as "fewer than two subjects have both values" (' + JSON.stringify(r.onepair.unavailable) + (r.onepair.has008 ? ', p = .008 shown' : '') + ')');
    ok(r.matched.has156 && r.matched.unavailable.length === 0, 'STAT-12: two complete pairs give the paired t, p = .156 as in R' + (r.matched.has156 ? '' : ' -- ' + JSON.stringify(r.matched.txt)));
    ok(!r.nooverlap.has008 && r.nooverlap.unavailable.length === 1, 'STAT-12: no complete pair is explained, not run as Welch (' + JSON.stringify(r.nooverlap.unavailable) + ')');
    await ctx.close();
}

// ---- STAT-16: rank comparisons that cannot run stay listed ----
{
    const { ctx, page } = await boot();
    const r = await page.evaluate(async () => {
        const O = window.__sa, S = window.PS_SHELL, out = {};
        const rows = [['A', 5], ['A', 5], ['A', 5], ['B', 5], ['B', 5], ['B', 5], ['C', 1], ['C', 2], ['C', 3]];
        S.loadTable('tied3', ['g', 'y'], rows, { g: 'nominal', y: 'continuous' });
        S.setModule('plotbuilder'); S.setRoles('plotbuilder', { xvar: 'g', yvar: 'y' });
        await O.s(1500);
        await O.openStats('pairs');
        const sel = document.querySelector('select[data-cmp-test]');
        if (!sel) return { error: 'no test select' };
        sel.value = 'mannWhitneyU'; sel.dispatchEvent(new Event('change', { bubbles: true }));
        await O.s(900);
        out.unavailable = [...document.querySelectorAll('[data-cmp-unavailable]')].map(e => e.innerText);
        out.tab = !!document.querySelector('[data-st-tab="pairs"]') || !!document.querySelector('[data-st-pane="pairs"]');
        // Only the two tied groups: no valid pair at all.
        S.loadTable('tied2', ['g', 'y'], rows.slice(0, 6), { g: 'nominal', y: 'continuous' });
        S.setModule('plotbuilder'); S.setRoles('plotbuilder', { xvar: 'g', yvar: 'y' });
        await O.s(1500);
        await O.openStats('pairs');
        const sel2 = document.querySelector('select[data-cmp-test]');
        if (sel2) { sel2.value = 'mannWhitneyU'; sel2.dispatchEvent(new Event('change', { bubbles: true })); await O.s(900); }
        out.unavailable2 = [...document.querySelectorAll('[data-cmp-unavailable]')].map(e => e.innerText);
        return out;
    });
    if (r.error) ok(false, 'STAT-16: ' + r.error);
    else {
        ok(r.unavailable.length === 1 && /A vs B/.test(r.unavailable[0]) && /tied/i.test(r.unavailable[0]),
            'STAT-16: A vs B is listed with "every value is tied" and no p (' + JSON.stringify(r.unavailable) + ')');
        ok(r.unavailable2.length === 1, 'STAT-16: with only the two tied groups the tab still explains the pair (' + JSON.stringify(r.unavailable2) + ')');
    }
    await ctx.close();
}

// ---- STAT-13 / STAT-14 / STAT-15: survey scales ----
{
    const { ctx, page } = await boot();
    const r = await page.evaluate(async () => {
        const O = window.__sa, S = window.PS_SHELL, out = {};
        const likert = async (name, header, rows, types, levels, rev) => {
            S.loadTable(name, header, rows, types, levels);
            S.chart().options.likertplotbuilder = { graphType: 'likertdiverging', likertReverseItems: rev || [] };
            S.setRoles('likertplotbuilder', { items: header });
            S.setModule('likertplotbuilder');
            await O.s(1500);
            return S.buildPayload();
        };
        // STAT-13: a declared 1-5 scale where nobody chose 1.
        const A = [3, 4, 5, 4, 3, 5, 4, 4, 3, 5], B = [2, 2, 2, 2, 2, 3, 3, 3, 5, null];
        const p13 = await likert('ordinal', ['A', 'B'], A.map((v, i) => [v, B[i]]),
            { A: 'ordinal', B: 'ordinal' }, { A: ['1', '2', '3', '4', '5'], B: ['1', '2', '3', '4', '5'] }, ['B']);
        await O.openStats('means');
        out.s13 = { levels: p13.likertLevels, codes: p13.likertCodes,
                    pane: ((document.querySelector('[data-st-pane="means"]') || {}).innerText || '').slice(0, 400) };
        // STAT-14: every respondent's total is the same.
        const rA = [0.1, 0.2, 0, 0.3, 0.1, 0.2], rB = [0.2, 0.1, 0.3, 0, 0.2, 0.1];
        for (const [nm, k] of [['round', 1], ['roundInt', 10]]) {
            const p = await likert(nm, ['A', 'B'], rA.map((v, i) => [v * k, rB[i] * k]), { A: 'continuous', B: 'continuous' }, null, []);
            await O.openStats('alpha');
            out[nm] = { alpha: p.likertAlpha, pane: ((document.querySelector('[data-st-pane="alpha"]') || {}).innerText || '').slice(0, 300) };
        }
        // STAT-15: codes 1, 2, 5 and the same codes times 1e-11, B reversed.
        for (const [nm, k] of [['gap', 1], ['tiny', 1e-11]]) {
            const gA = [1, 2, 5, 1, 2, 5], gB = [2, 2, 2, 2, 1, 5];
            const p = await likert(nm, ['A', 'B'], gA.map((v, i) => [v * k, gB[i] * k]), { A: 'continuous', B: 'continuous' }, null, ['B']);
            const d = window.gb2_undo.getData();
            out[nm] = { codes: d.likertCodes, payloadCodes: p.likertCodes, rev: d.likertReverseItems };
        }
        return out;
    });
    const c13 = r.s13.codes || [];
    ok(c13[0] === 1 && c13[c13.length - 1] === 5 && (r.s13.levels || []).length === 5,
        'STAT-13: the declared 1-5 scale keeps its unused 1 (levels ' + JSON.stringify(r.s13.levels) + ')');
    ok(/3\.33/.test(r.s13.pane) && !/4\.33/.test(r.s13.pane), 'STAT-13: reversed B has mean 3.33 (6 - x), not 4.33' + (/3\.33/.test(r.s13.pane) ? '' : ' -- ' + JSON.stringify(r.s13.pane)));
    for (const nm of ['round', 'roundInt']) {
        const a = r[nm].alpha || {};
        ok(a.reason === 'constant-total' && typeof a.alpha !== 'number' && /same total score/i.test(r[nm].pane),
            'STAT-14 ' + nm + ': alpha withheld, the panel says every total is the same (' + JSON.stringify(a) + ')');
    }
    const want4 = (codes, k) => (codes || []).some(c => Math.abs(c - 4 * k) <= 1e-9 * 5 * k);
    ok(want4(r.gap.codes, 1) && want4(r.tiny.codes, 1e-11) && r.gap.codes.length === r.tiny.codes.length,
        'STAT-15: the reflected code 4 joins the scale for regular and 1e-11 codes alike (' + JSON.stringify(r.gap.codes) + ' / ' + JSON.stringify(r.tiny.codes) + ')');
    await ctx.close();
}

// ======== Audit part 4 ========

// ---- STAT-17: a bracket whose test can no longer run says n/a, not "*" ----
{
    const { ctx, page } = await boot();
    const r = await page.evaluate(async () => {
        const O = window.__sa, S = window.PS_SHELL, out = {};
        S.loadTable('brk', ['A', 'B'], [[1, 6], [2, 5], [3, null], [null, 7]], { A: 'continuous', B: 'continuous' });
        S.setModule('rmplotbuilder'); S.setRoles('rmplotbuilder', { measures: ['A', 'B'] });
        await O.s(1500);
        window.__gb2_setOption('annotationsJson', JSON.stringify([{ id: 'brk17', kind: 'bracket', text: '*',
            autoPValue: true, autoPTest: 'auto', autoPTail: 'two', anchorLeftCat: 'A', anchorRightCat: 'B', x: 200, x2: 320, y: 60 }]));
        const label = () => [...document.querySelectorAll('.graphbuilder2-host [data-role="bracket-text"]')].map(t => t.textContent.trim());
        for (let i = 0; i < 40 && !label().length; i++) await O.s(150);
        await O.s(600);
        out.two = label();
        S.setExcluded('B', 1, true); await O.s(1600);
        out.one = label();
        S.setExcluded('B', 1, false); await O.s(1600);
        out.back = label();
        return out;
    });
    ok(r.two.length === 1 && r.two[0] !== '*' && r.two[0] !== 'n/a', 'STAT-17: two complete pairs label the bracket with the test (' + JSON.stringify(r.two) + ')');
    ok(r.one.length === 1 && r.one[0] === 'n/a', 'STAT-17: after excluding B = 5 the bracket says n/a, not "*" (' + JSON.stringify(r.one) + ')');
    ok(JSON.stringify(r.back) === JSON.stringify(r.two), 'STAT-17: restoring the value restores the label (' + JSON.stringify(r.back) + ')');
    await ctx.close();
}

// ---- STAT-19: bin labels stay distinct for nano-scale data ----
{
    const { ctx, page } = await boot();
    const r = await page.evaluate(async () => {
        const O = window.__sa, S = window.PS_SHELL;
        const v = [0, 1, 1, 2, 3, 4, 4, 6, 10, 16].map(x => [x * 1e-9]);
        S.loadTable('nano', ['x'], v, { x: 'continuous' });
        S.setModule('distplotbuilder'); S.setRoles('distplotbuilder', { var: 'x' });
        await O.s(600);
        window.setOption('graphType', 'histogram'); await O.s(300);
        window.setOption('histBins', 4); await O.s(1500);
        await O.openStats('bins');
        const pane = document.querySelector('[data-st-pane="bins"]');
        const txt = pane ? pane.innerText : '';
        const labs = (txt.match(/[-0-9.e]+ to <?[-0-9.e]+/g) || []);
        return { labs, txt: txt.slice(0, 400) };
    });
    ok(r.labs.length >= 4 && new Set(r.labs).size === r.labs.length && !r.labs.some(l => /^0\.0+ to <?0\.0+$/.test(l)),
        'STAT-19: the four bins have distinct labels (' + JSON.stringify(r.labs) + ')' + (r.labs.length ? '' : ' -- ' + JSON.stringify(r.txt)));
    await ctx.close();
}

ok(pageErrors.length === 0, 'no page errors (' + pageErrors.slice(0, 2).join(' | ') + ')');
console.log((fail === 0 ? 'STAT AUDIT 02 CHECK PASS' : 'STAT AUDIT 02 CHECK FAIL') + ' (' + pass + ' ok, ' + fail + ' failing)');
await browser.close();
process.exit(fail === 0 ? 0 : 1);
