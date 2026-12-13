// Publication readiness audit, Dec 2026 (PUB-01 to PUB-09). The cases are
// the audit's own small projects (fixtures/publication, saved pages
// stripped):
//
//   PUB-01 a one-tailed bracket under Tukey, Games-Howell or Dunnett is
//          tested two-tailed (their adjusted p is two-sided): the label no
//          longer says "one-tailed" beside the two-sided .037, the Tails
//          select shows Two-tailed with its one-tailed options off and a
//          note, and Correct = None brings the one-tailed .982 back.
//   PUB-02 the Omnibus highlight and the interaction caution decide on the
//          unrounded p, on both sides of .05 and .10, and for a p of
//          .04999999594 that prints ".050000" (the classic row agrees with
//          the Welch row).
//   PUB-03 a Notebook page of ticked comparisons keeps the whole section
//          heading: two East comparisons at different doses stay distinct.
//   PUB-04 the Omnibus Notebook page keeps the complete-case count, and the
//          copied Compare pairs table and ticked page keep the sample rule.
//   PUB-05 the copied chi-square table keeps Fisher's exact p (.100, not
//          .100000) and the small-count warning, as text and as HTML.
//   PUB-06 the 95% interval beside d and dz inverts the noncentral t
//          (Torry's choice): the audit's two-per-group, three-per-group and
//          three-paired targets from R and SciPy.
//   PUB-07 the figure caption and long description say what the p-values
//          are: raw or Holm-adjusted across the 3 pairs for the matrix, the
//          tests, Holm family and interval scope for placed brackets.
//   PUB-08 an exact Mann-Whitney result prints no approximate z, and the
//          rank effect is explained as balance with its sign, not overlap.
//   PUB-09 a rich table copy italicizes the statistic symbols.
//
// Run from the repo root: node standalone/verify/publication-audit-dec2026-check.mjs
import fs from 'node:fs';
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
const FIX = path.join(HERE, 'fixtures', 'publication');
const PAGE = 'file://' + (process.env.PS_PAGE ? path.resolve(process.env.PS_PAGE)
                                              : path.resolve(HERE, '..', 'index.html'));
let pass = 0, fail = 0;
function ok(cond, label) {
    if (cond) { pass++; console.log('  ok  ' + label); }
    else { fail++; console.log('  FAIL ' + label); }
}
const J = v => JSON.stringify(v);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await chromium.launch();
const pageErrors = [];

async function boot() {
    const ctx = await browser.newContext({ viewport: { width: 1490, height: 990 } });
    const page = await ctx.newPage();
    page.on('pageerror', e => pageErrors.push(String(e)));
    await page.addInitScript(() => {
        try { localStorage.clear(); localStorage.setItem('psstandalone.coach.clickToEdit.v1', '1'); } catch (e) {}
    });
    await page.goto(PAGE);
    await page.waitForFunction(() => !!window.PS_SHELL);
    await sleep(500);
    return page;
}
async function openFix(name) {
    const page = await boot();
    await page.evaluate(t => window.PS_SHELL.openProjectText(t), fs.readFileSync(path.join(FIX, name + '.pand'), 'utf8'));
    await sleep(1800);
    return page;
}
async function statsTab(page, tab) {
    const vis = await page.evaluate(() => !!Array.from(document.querySelectorAll('[data-st-tab]')).find(e => e.offsetWidth));
    if (!vis) { await page.locator('button[title=Statistics]:visible').first().click(); await sleep(400); }
    const t = page.locator('[data-st-tab="' + tab + '"]:visible').first();
    if (await t.count()) { await t.click(); await sleep(600); }
}
async function pick(page, sel, value) {
    await page.evaluate(([s0, v]) => {
        const s = Array.from(document.querySelectorAll(s0)).find(e => e.offsetWidth);
        if (!s) return;
        s.value = v; s.dispatchEvent(new Event('change', { bubbles: true }));
    }, [sel, value]);
    await sleep(800);
}
async function labels(page) {
    const svg = await page.evaluate(() => {
        const h = document.querySelector('.graphbuilder2-host');
        try { return String(h.__gb2_serializeSvg()); } catch (e) { return ''; }
    });
    return Array.from(svg.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)).map(m => m[1].replace(/<[^>]+>/g, '')
        .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')).filter(t => /^t\(/.test(t));
}
// Click a copy button and capture what it put on the clipboard.
async function copyOf(page, sel) {
    return page.evaluate((s0) => {
        const btn = Array.from(document.querySelectorAll(s0)).find(e => e.offsetWidth);
        if (!btn) return null;
        const cap = {};
        const h = e => { cap.plain = e.clipboardData.getData('text/plain'); cap.html = e.clipboardData.getData('text/html'); };
        document.addEventListener('copy', h, false);
        btn.click();
        document.removeEventListener('copy', h, false);
        return cap;
    }, sel);
}
async function omniRows(page) {
    return page.evaluate(() => {
        const pane = document.querySelector('[data-st-pane="omnibus"]');
        if (!pane) return [];
        return Array.from(pane.querySelectorAll('tr')).slice(1).map(tr => {
            const td = tr.children;
            return { term: (td[0] && td[0].innerText || '').trim(), p: (td[3] && td[3].innerText || '').trim(),
                     chip: !!(td[3] && td[3].querySelector('[data-cmp-sig]')) };
        });
    });
}
async function lastMoment(page) {
    return page.evaluate(() => {
        const pb = JSON.parse(window.PS_SHELL.projectText()).project.pinboards || [];
        const pins = [].concat(...pb.map(b => b.pins || []));
        const v = pins[pins.length - 1];
        return v ? String(v.momText || '') : '';
    });
}

// ---------------------------------------------------------------- PUB-01
console.log('PUB-01: directional brackets under Tukey, Games-Howell and Dunnett');
for (const c of ['tukey', 'gamesHowell', 'dunnett']) {
    const page = await openFix('balanced-' + c + '-greater');
    const l = await labels(page);
    ok(l.length === 1 && /p = \.037/.test(l[0]) && !/one-tailed/.test(l[0]),
       c + ': the label reports the two-sided .037 without calling it one-tailed (' + J(l) + ')');
    await page.close();
}
{
    const page = await openFix('under001-tukey-greater');
    const l = await labels(page);
    ok(l.length === 1 && !/one-tailed/.test(l[0]), 'under001 Tukey: no one-tailed claim beside p < .001 (' + J(l) + ')');
    await page.close();
}
{
    const page = await openFix('balanced-none-greater');
    const l = await labels(page);
    ok(l.length === 1 && /p = \.982, one-tailed/.test(l[0]), 'control: with no correction the one-tailed p is .982 (' + J(l) + ')');
    await page.close();
}
{
    const page = await openFix('balanced-tukey-greater');
    await page.locator('#psroot svg text').filter({ hasText: /^t\(10\)/ }).first().click();
    await sleep(700);
    const statsT = page.locator('[data-ba-tab="stats"], [data-tab="stats"]').filter({ hasText: /Stat/ }).first();
    if (await statsT.count()) { await statsT.click(); await sleep(500); }
    const ui = await page.evaluate(() => {
        const t = Array.from(document.querySelectorAll('[data-field="autoPTail"]')).find(e => e.offsetWidth);
        const note = Array.from(document.querySelectorAll('[data-role="autoP-tail-note"]')).find(e => e.offsetWidth);
        const res = Array.from(document.querySelectorAll('[data-role="autoP-result"]')).find(e => e.offsetWidth);
        return t ? { value: t.value, off: Array.from(t.options).filter(o => o.disabled).map(o => o.value),
                     note: note ? note.textContent : '', readout: res ? res.textContent : '' } : null;
    });
    ok(ui && ui.value === 'two' && J(ui.off) === J(['greater', 'less']) && /two-sided/.test(ui.note) && /left > right/.test(ui.note),
       'the Tails select shows Two-tailed, one-tailed options off, and says why (' + J(ui && { value: ui.value, off: ui.off, note: ui.note }) + ')');
    ok(ui && /two-tailed: Tukey's p is two-sided/.test(ui.readout), 'the readout says the bracket was tested two-tailed');
    await pick(page, '[data-field="autoPCorrection"]', 'none');
    await sleep(600);
    const l2 = await labels(page);
    const t2 = await page.evaluate(() => {
        const t = Array.from(document.querySelectorAll('[data-field="autoPTail"]')).find(e => e.offsetWidth);
        return t ? t.value : null;
    });
    ok(/p = \.982, one-tailed/.test(l2[0] || '') && t2 === 'greater',
       'Correct = None brings the saved one-tailed test back (' + J(l2) + ', ' + t2 + ')');
    await page.close();
}

// ---------------------------------------------------------------- PUB-02
console.log('PUB-02: Omnibus decisions use the unrounded p');
for (const [name, alpha, sig] of [['under05', null, true], ['over05', null, false], ['under10', '0.1', true], ['over10', '0.1', false]]) {
    const page = await openFix(name);
    if (alpha) { await statsTab(page, 'pairs'); await pick(page, '[data-cmp-alpha]', alpha); }
    await statsTab(page, 'omnibus');
    const r = await omniRows(page);
    const main = r.find(x => /^Main effect/.test(x.term)), welch = r.find(x => /^Welch/.test(x.term));
    ok(main && main.chip === sig && welch && welch.chip === sig,
       name + ': the classic and Welch rows ' + (sig ? 'are' : 'are not') + ' marked significant (' + J(r.map(x => x.p + (x.chip ? '*' : ''))) + ')');
    await page.close();
}
for (const [name, sig] of [['interaction-under', true], ['interaction-over', false]]) {
    const page = await openFix(name);
    await statsTab(page, 'omnibus');
    const r = await omniRows(page);
    const inter = r.find(x => /^Interaction/.test(x.term));
    const help = await page.evaluate(() => (document.querySelector('[data-st-pane="omnibus"]') || {}).innerHTML || '');
    ok(inter && inter.chip === sig && (sig ? /is below your \.05 cutoff, so the factors do not act independently/.test(help)
                                           : /main effects can be read on their own/.test(help)),
       name + ': the interaction row and its explanation agree (' + (inter && inter.p) + ')');
    await page.close();
}
{
    // t = 2.2281389 on 10 df: R gives p = .0499999959, printed ".050000".
    const page = await boot();
    const d = 2.406665075, rowsT = [];
    for (let i = 1; i <= 6; i++) { rowsT.push(['A', String(i)]); rowsT.push(['B', String(i + d)]); }
    await page.evaluate(r => {
        const S = window.PS_SHELL;
        S.loadTable('edge', ['Group', 'Score'], r, { Group: 'nominal', Score: 'continuous' });
        S.setModule('plotbuilder');
        S.setRoles('plotbuilder', { xvar: 'Group', yvar: 'Score' });
    }, rowsT);
    await sleep(1500);
    // reopen as a saved project (this also clears the welcome dialog)
    await page.evaluate(() => window.PS_SHELL.openProjectText(window.PS_SHELL.projectText()));
    await sleep(1800);
    await statsTab(page, 'omnibus');
    const r = await omniRows(page);
    const main = r.find(x => /^Main effect/.test(x.term)), welch = r.find(x => /^Welch/.test(x.term));
    ok(main && main.chip && welch && welch.chip,
       'p = .04999999594 is below .05 on the classic row as on the Welch row (' + J(r.map(x => x.p + (x.chip ? '*' : ''))) + ')');
    await page.close();
}

// ---------------------------------------------------------------- PUB-03
console.log('PUB-03: Notebook comparison lines keep the panel and the dose');
{
    const page = await openFix('sites');
    await statsTab(page, 'pairs');
    const boxes = page.locator('[data-cmp-cb]:visible');
    const n = await boxes.count();
    for (let i = 0; i < n; i++) await boxes.nth(i).setChecked(true);
    await sleep(300);
    await page.locator('[data-ps-moment-keep-ticked]').first().click();
    await sleep(1200);
    const txt = await lastMoment(page);
    const east = txt.split('\n').filter(l => /^East\b/.test(l) && /Control vs Drug/.test(l));
    const heads = east.map(l => l.split(': Control vs Drug')[0]);
    ok(east.length === 2 && new Set(heads).size === 2 && heads.every(h => /Low|High/.test(h)),
       'the two East Control vs Drug lines name their dose (' + J(heads) + ')');
    await page.close();
}

// ---------------------------------------------------------------- PUB-04
console.log('PUB-04: the sample each test used travels with it');
{
    const page = await openFix('partial');
    await statsTab(page, 'omnibus');
    await page.locator('[data-ps-moment-keep-omni]').first().click();
    await sleep(1200);
    const omni = await lastMoment(page);
    ok(/This test uses the 5 of 8 subjects/.test(omni), 'the Omnibus Notebook page keeps the complete-case count (' + J(omni.slice(-160)) + ')');
    await statsTab(page, 'pairs');
    await pick(page, '[data-st-pane="pairs"] select[aria-label="Multiple-comparison correction"]', 'holm');
    const cp = await copyOf(page, '[data-st-act="cmpcopy"], [data-st-act="copypairs"]');
    ok(cp && /\nNote\. .*5 subjects complete across all occasions/.test(cp.plain || ''),
       'the copied Compare pairs table keeps the complete-case rule (' + J(cp && (cp.plain || '').split('\n').slice(-1)[0].slice(0, 120)) + ')');
    const boxes = page.locator('[data-cmp-cb]:visible');
    if (await boxes.count()) await boxes.first().setChecked(true);
    await sleep(300);
    await page.locator('[data-ps-moment-keep-ticked]').first().click();
    await sleep(1200);
    const tick = await lastMoment(page);
    ok(/subjects complete across all occasions/.test(tick), 'the ticked comparisons page keeps it too');
    await page.close();
}

// ---------------------------------------------------------------- PUB-05
console.log('PUB-05: a copied chi-square table keeps the exact test and the warning');
{
    const page = await openFix('sparse');
    await statsTab(page, 'chisq');
    const cp = await copyOf(page, '[data-st-act="copychtbl"]');
    const plain = (cp && cp.plain) || '', html = (cp && cp.html) || '';
    ok(/Fisher's exact test: p = \.100 \(exact/.test(plain) && /smallest expected count is 1\.5/.test(plain),
       'plain text keeps Fisher\'s p = .100 and the small-count warning');
    ok(/<i>Note\.<\/i>/.test(html) && /Fisher/.test(html) && /Heads up/.test(html), 'and so does the HTML copy');
    ok(!/\.100000/.test(plain), 'an exact .100 prints with three digits');
    await page.close();
}

// ---------------------------------------------------------------- PUB-06
console.log('PUB-06: effect-size intervals invert the noncentral t (Torry\'s choice)');
// The audit's independent R / SciPy targets (intervals.tsv).
for (const [name, want] of [['tiny', '95% CI [-11.15, -0.35]'], ['small', '95% CI [-5.50, -0.38]'], ['paired-small', '95% CI [0.14, 5.94]']]) {
    const page = await openFix(name);
    const l = await labels(page);
    ok(l.length === 1 && l[0].indexOf(want) >= 0, name + ': ' + want + ' (' + J(l) + ')');
    await page.close();
}

// ---------------------------------------------------------------- PUB-07
console.log('PUB-07: captions say whether p-values are adjusted');
{
    const note = async (name) => {
        const page = await openFix(name);
        const r = await page.evaluate(() => {
            const h = document.getElementById('psroot');
            return { n: h.__gb2_statsNote ? h.__gb2_statsNote() : '', d: h.__gb2_accessibleDescription ? h.__gb2_accessibleDescription() : '' };
        });
        await page.close();
        return r;
    };
    const none = await note('matrix-none'), holm = await note('matrix-holm'), fam = await note('family-holm');
    ok(/not adjusted/.test(none.n) && /Holm-adjusted across the 3 variable pairs/.test(holm.n) && /\* p < \.05/.test(holm.n),
       'matrix: raw vs Holm across 3 pairs, with the star key (' + J([none.n, holm.n]) + ')');
    ok(/The 3 comparisons use pooled t/.test(fam.n) && /Holm adjustment across 3 comparisons/.test(fam.n) &&
       /invert the noncentral t distribution/.test(fam.n),
       'placed brackets: tests, Holm family and interval method (' + J(fam.n) + ')');
    ok(fam.d.indexOf(fam.n) >= 0, 'the long description carries the same note');
}

// ---------------------------------------------------------------- PUB-08 / PUB-09
console.log('PUB-08/09: rank results and rich copies');
{
    const page = await openFix('rank-cross');
    await statsTab(page, 'pairs');
    await pick(page, '[data-st-pane="pairs"] select[aria-label="Statistical test"]', 'mannWhitneyU');
    const r = await page.evaluate(() => Array.from(document.querySelectorAll('[data-st-pane="pairs"] [data-cmp-apa]'))
        .filter(e => e.offsetWidth).map(e => e.innerText.replace(/\s+/g, ' ').trim()));
    ok(r.length && r.every(x => /U = /.test(x) && !/z = /.test(x)), 'an exact Mann-Whitney row prints U and p, no approximate z (' + J(r) + ')');
    const html = await page.evaluate(() => (document.querySelector('[data-st-pane="pairs"]') || {}).innerHTML || '');
    ok(!/overlap fully/.test(html) && /wins balance/.test(html) && /second group tends to rank higher/.test(html),
       'the rank effect is explained as balance, with its sign');
    await page.close();
}
{
    const page = await openFix('family-holm');
    await statsTab(page, 'pairs');
    const cp = await copyOf(page, '[data-st-act="cmpcopy"], [data-st-act="copypairs"]');
    ok(cp && /<i>t<\/i>\(/.test(cp.html || '') && !/<i>/.test(cp.plain || ''), 'a rich table copy italicizes t; the plain copy stays plain');
    await page.close();
}

ok(pageErrors.length === 0, 'no page errors' + (pageErrors.length ? ' (' + pageErrors[0] + ')' : ''));
await browser.close();
console.log(fail ? `PUBLICATION AUDIT CHECK FAIL (${fail} of ${pass + fail})` : `PUBLICATION AUDIT CHECK PASS (${pass})`);
process.exit(fail ? 1 : 0);
