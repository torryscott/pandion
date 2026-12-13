// Statistical reporting audit, Dec 2026 (RP-01 to RP-11). The numbers a
// reader takes away from the Statistics panel, the tooltips, the copied
// tables and the export caption must say what the chart and the data say.
//   RP-01  a 99% interval with df = 1 is 11 +/- 63.657, not 11 +/- 20
//   RP-02  the within-subject SE is computed, not the half-width over a
//          capped multiplier (2.12, not 6.75)
//   RP-03  a median chart keeps the means' within-subject SEs (.51 .98 1.36)
//   RP-04  a variable against itself carries no p value, and no
//          coefficient when it has no variation
//   RP-05  values below .005 do not print as 0.00
//   RP-06  readouts from 1000 up keep their decimals; 1e-11 is not 0
//   RP-07  captions and descriptions claim only error bars that are drawn
//          and name the difference-adjusted interval in words
//   RP-08  frequency captions name the within-category percent and leave
//          out roles a pie ignores
//   RP-09  the histogram table's percents use the chart's denominator
//   RP-10  rank coefficients are named as such in hover and copy
//   RP-11  p values that round onto .05 / .01 / .001 show their side
// Fixtures: fixtures/reporting/cases.json (the audit's synthetic inputs).
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

function loadPlaywright() {
    for (const base of [process.cwd(), new URL('.', import.meta.url).pathname, '/private/tmp', '/tmp']) {
        try { return createRequire(path.join(base, 'x.js'))('playwright'); } catch { /* next */ }
    }
    console.error('playwright not found'); process.exit(2);
}
const { chromium } = loadPlaywright();
const here = new URL('.', import.meta.url).pathname;
const pageUrl = 'file://' + (process.env.PS_PAGE
    ? path.resolve(process.env.PS_PAGE) : path.resolve(here, '..', 'index.html'));
const CASES = JSON.parse(fs.readFileSync(path.join(here, 'fixtures/reporting/cases.json'), 'utf8'));
let failed = 0, passed = 0;
function ok(cond, msg) {
    if (cond) { passed++; console.log('  ok  ' + msg); }
    else { failed++; console.log('  FAIL  ' + msg); }
}
const browser = await chromium.launch();
const pageErrors = [];
async function open(name) {
    const page = await browser.newPage({ viewport: { width: 1500, height: 1000 } });
    page.on('pageerror', e => pageErrors.push(name + ': ' + String(e)));
    await page.addInitScript(() => { try { localStorage.setItem('psstandalone.coach.clickToEdit.v1', '1'); } catch (e) {} });
    await page.goto(pageUrl);
    await page.waitForTimeout(700);
    if (await page.locator('#ps-welcome-new').isVisible().catch(() => false)) {
        await page.click('#ps-welcome-new'); await page.waitForTimeout(400);
    }
    await page.evaluate(async (s) => {
        const w = ms => new Promise(r => setTimeout(r, ms)); const S = window.PS_SHELL;
        S.loadTable('case', s.h, s.rows.map(r => r.map(v => v == null ? '' : String(v))), s.types, null);
        await w(500);
        S.setModule(s.m); S.setRoles(s.m, s.roles); await w(700);
        for (const k in s.opts) { window.setOption(k, s.opts[k]); await w(80); }
        S.setWorkspace('chart'); await w(1500);
    }, CASES[name]);
    return page;
}
async function pane(page, tab) {
    await page.locator('button[title="Statistics"]').first().click();
    await page.waitForTimeout(600);
    await page.locator(`[data-st-tab="${tab}"]`).first().click();
    await page.waitForTimeout(500);
    return page.locator(`[data-st-pane="${tab}"]`).first().innerText();
}
function rows(text) {
    return text.split('\n').filter(l => l.includes('\t')).map(l => l.split('\t'));
}
async function hover(page, selector) {
    const el = page.locator(selector).first();
    await el.hover({ force: true });
    await page.waitForTimeout(250);
    return page.evaluate(() => {
        const tips = [...document.querySelectorAll('div')].filter(d =>
            d.style && d.style.display === 'block' && d.style.position &&
            /fixed|absolute/.test(d.style.position) && d.innerText.trim().length);
        return tips.map(t => t.innerText).join('\n---\n');
    });
}
const caption = page => page.evaluate(() => window.PS_SHELL.provenanceSentence());
const aria = page => page.evaluate(() => {
    const s = document.querySelector('svg[data-role="gb2-chart-svg"]');
    return s ? s.getAttribute('aria-label') : '';
});

console.log('RP-01/02/03: intervals and within-subject SEs');
{
    let p = await open('n2-99'); let r = rows(await pane(p, 'desc'));
    let a = r.find(x => x[0] === 'A');
    ok(a && a[7] === '-52.66' && a[8] === '74.66', `n2-99: A 99% CI -52.66 to 74.66 (${a && a.slice(7)})`);
    await p.close();
    p = await open('rm99'); r = rows(await pane(p, 'desc'));
    a = r.find(x => x[0] === 'A'); let b = r.find(x => x[0] === 'B');
    ok(a && b && a[6] === '2.12' && b[6] === '2.12', `rm99: within SE 2.12 for both (${a && a[6]}, ${b && b[6]})`);
    ok(a && a[7] === '-124.04' && a[8] === '146.04', `rm99: A 99% CI -124.04 to 146.04 (${a && a.slice(7)})`);
    await p.close();
    for (const nm of ['rm-median', 'rm-mean']) {
        p = await open(nm); r = rows(await pane(p, 'desc'));
        const se = ['A', 'B', 'C'].map(c => (r.find(x => x[0] === c) || [])[6]);
        ok(se.join(' ') === '0.51 0.98 1.36', `${nm}: within SEs .51 .98 1.36 (${se.join(' ')})`);
        a = r.find(x => x[0] === 'A');
        ok(a && a[7] === '2.18' && a[8] === '4.82', `${nm}: A mean interval 2.18 to 4.82 (${a && a.slice(7)})`);
        await p.close();
    }
}

console.log('RP-04/10: correlation diagonal and method names');
{
    let p = await open('sparse');
    let t = await hover(p, 'rect[data-role="corr-cell"][data-a="Z"][data-b="Z"]');
    ok(/Undefined/.test(t) && !/\bp\b/.test(t.replace(/^.*\n/, '')), `sparse: Z x Z is undefined, with no p (${JSON.stringify(t)})`);
    await p.close();
    p = await open('zerovar');
    t = await hover(p, 'rect[data-role="corr-cell"][data-a="Z"][data-b="Z"]');
    ok(/Undefined/.test(t) && !/p [<=]/.test(t), `zerovar: constant Z x Z is undefined, with no p (${JSON.stringify(t)})`);
    await p.close();
    p = await open('raw');
    t = await hover(p, 'rect[data-role="corr-cell"][data-a="X"][data-b="X"]');
    ok(/Same variable/.test(t) && !/p [<=]/.test(t), `raw: X x X is 1 by definition, no p (${JSON.stringify(t)})`);
    const xy = await hover(p, 'rect[data-role="corr-cell"][data-a="X"][data-b="Y"], rect[data-role="corr-cell"][data-a="Y"][data-b="X"]');
    ok(/\br = /.test(xy) && /p [<=]/.test(xy), `raw: X x Y keeps its Pearson r and p (${JSON.stringify(xy)})`);
    await p.close();
    p = await open('holm');
    t = await hover(p, 'rect[data-role="corr-cell"][data-a="X"][data-b="X"]');
    ok(!/adj|Holm|p [<=]/i.test(t), `holm: the diagonal shows no adjusted p (${JSON.stringify(t)})`);
    await p.close();
    for (const [nm, sym, word] of [['tau', 'τ-b', 'Kendall tau-b'], ['rho', 'ρ', 'Spearman rho']]) {
        p = await open(nm);
        t = await hover(p, 'rect[data-role="corr-cell"][data-a="X"][data-b="Y"], rect[data-role="corr-cell"][data-a="Y"][data-b="X"]');
        ok(t.includes(sym + ' = '), `${nm}: hover names ${sym} (${JSON.stringify(t)})`);
        const txt = await pane(p, 'summary').catch(() => '');
        const btn = await p.locator('button', { hasText: /^Copy matrix/ }).first().innerText().catch(() => '');
        ok(btn === `Copy matrix (${sym} values)`, `${nm}: copy button says ${sym} (${btn})`);
        await p.close();
    }
}

console.log('RP-05/06: small and offset values');
{
    let p = await open('tiny'); let r = rows(await pane(p, 'desc'));
    const a = r.find(x => x[0] === 'A'), b = r.find(x => x[0] === 'B');
    ok(a && b && Number(a[2]) > 0 && Number(b[2]) > Number(a[2]), `tiny: means are nonzero and distinct (${a && a[2]}, ${b && b[2]})`);
    ok(a && Math.abs(Number(a[2]) - 0.000035) < 1e-9, `tiny: A mean 0.000035 (${a && a[2]})`);
    ok(a && Number(a[6]) > 0 && Number(a[7]) > 0 && Number(a[8]) > Number(a[7]), `tiny: SE and interval are nonzero (${a && a.slice(6)})`);
    await p.close();
    p = await open('regular'); r = rows(await pane(p, 'desc'));
    ok(r.some(x => x[0] === 'A' && /^\d+\.\d\d$/.test(x[2])), 'regular control: two decimals as before');
    await p.close();
    p = await open('offset');
    const ta = await hover(p, '[data-bar-cat="A"]');
    const tb = await hover(p, '[data-bar-cat="B"]');
    const mA = (ta.match(/Mean = ([\d.]+)/) || [])[1], mB = (tb.match(/Mean = ([\d.]+)/) || [])[1];
    const ciA = (ta.match(/CI: ([\d.]+) to ([\d.]+)/) || []).slice(1);
    ok(mA && mB && mA !== mB && mA !== '1000', `offset: means read apart (${mA}, ${mB})`);
    ok(ciA.length === 2 && ciA[0] !== ciA[1], `offset: interval ends read apart (${ciA.join(' to ')})`);
    await p.close();
}

console.log('RP-07/08: captions and descriptions');
{
    let p = await open('hidden'); let c = await caption(p);
    ok(/Error bars: None drawn/.test(c), `hidden: caption claims no error bars (${c})`);
    ok(!/Error bars show/.test(await aria(p)), 'hidden: description claims no error bars');
    await p.close();
    p = await open('singleton'); c = await caption(p);
    ok(/Error bars: None drawn/.test(c) && !/Error bars show/.test(await aria(p)), `singleton: one value per cell, no error-bar claim (${c})`);
    await p.close();
    p = await open('box'); c = await caption(p);
    ok(/Median, quartiles and whiskers/.test(c) && !/Summary: Mean|confidence/.test(c), `box: caption describes the box plot (${c})`);
    await p.close();
    p = await open('adjusted'); c = await caption(p);
    ok(/Difference-adjusted 95% interval/.test(c) && !/ci95c/.test(c), `adjusted: method in words (${c})`);
    await p.close();
    p = await open('regular'); c = await caption(p);
    ok(/Error bars: 95% confidence interval/.test(c), `regular control: 95% CI still named (${c})`);
    await p.close();
    p = await open('fill'); c = await caption(p);
    ok(/Percent within each Cat category/.test(c), `fill: names the within-category percent (${c})`);
    await p.close();
    p = await open('pie'); c = await caption(p);
    ok(!/Group By|Panels/.test(c) && /Pooled/.test(c), `pie: no inactive splits, pooling named (${c})`);
    await p.close();
    p = await open('dodge'); c = await caption(p);
    ok(/Group By: Team/.test(c) && /Statistic: Count/.test(c), `dodge control: grouped counts (${c})`);
    await p.close();
}

console.log('RP-09: histogram denominators');
{
    const p = await open('histzoom');
    const text = await pane(p, 'bins');
    const r = rows(text).filter(x => / to /.test(x[0]));
    ok(r.length === 3 && r.every(x => x[2] === '16.7'), `histzoom: each bin is 16.7% of all six values (${r.map(x => x[2]).join(', ')})`);
    ok(/outside the X range/.test(text), 'histzoom: the note names the values outside the range');
    await p.close();
}

console.log('RP-11: p values next to a threshold');
for (const [nm, want] of [['below05', '.0496'], ['above05', '.0504'], ['below01', '.0096'], ['above01', '.0104']]) {
    const p = await open(nm);
    const r = rows(await pane(p, 'pairs'));
    const row = r.find(x => /vs/.test(x.join(' ')));
    ok(row && row.includes(want), `${nm}: p reads ${want} (${row && row.join(' | ')})`);
    await p.close();
}

ok(!pageErrors.length, 'no page errors' + (pageErrors.length ? ': ' + pageErrors.join('; ') : ''));
await browser.close();
console.log(failed ? `REPORTING AUDIT CHECK FAIL (${passed} ok, ${failed} failing)`
                   : `REPORTING AUDIT CHECK PASS (${passed} ok, 0 failing)`);
process.exit(failed ? 1 : 0);
