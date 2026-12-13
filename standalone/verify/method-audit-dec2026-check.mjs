// Method audit, Dec 2026 (MS-01 to MS-10): one case per finding fixed, with
// the controls the audit named beside each.
//
//   MS-01 a pair across two panels pools the cells of both panels, so its
//         t, df and p do not depend on which panel comes first (the audit's
//         B contrast: p .541 on df 16 either way, not .000113 or .670).
//   MS-02 brackets placed from Compare pairs keep the table's correction
//         family: one placed pair of three stays n.s. under Holm, Bonferroni
//         and FDR, on the chart, in the SVG and after reopening; with
//         Correct set to None it is starred (control).
//   MS-04 the Compare pairs test belongs to its chart: a Wilcoxon or
//         Mann-Whitney pick does not ride into another project or chart,
//         and a chart with no computable pair still shows the Test select.
//   MS-05 the test guide says what Auto does under a correction.
//   MS-07 Help me choose prefills only the matched occasion columns.
//   MS-08 the complete-case note separates paired and independent rows.
//   MS-09 a project saved before the Automatic sphericity choice reopens on
//         Greenhouse-Geisser (Torry, Dec 13 2026); one saved now keeps
//         Automatic (control).
//   MS-10 a sparse 2 by 2 qualifies the pairwise tally and points to
//         Fisher's exact test; a dense table does not (control).
//
// Synthetic data is built inline (the audit's own values).
// Run from the repo root: node standalone/verify/method-audit-dec2026-check.mjs
import path from 'node:path';
import fs from 'node:fs';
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
    await page.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
    await page.goto(PAGE);
    await page.waitForFunction(() => !!window.PS_SHELL);
    await sleep(500);
    return page;
}
const cols = (obj) => {
    const header = Object.keys(obj);
    const n = obj[header[0]].length, rows = [];
    for (let i = 0; i < n; i++) rows.push(header.map(h => obj[h][i]));
    return { header, rows };
};
// Build a one-chart project in a scratch page and return its .pand text.
async function makeProject(spec) {
    const page = await boot();
    const { header, rows } = cols(spec.data);
    await page.evaluate(s => {
        const S = window.PS_SHELL;
        S.loadTable(s.name, s.header, s.rows, s.types);
        S.setModule(s.module);
        S.setRoles(s.module, s.roles);
        for (const k in s.options) window.setOption(k, s.options[k]);
    }, { name: spec.name, header, rows, types: spec.types, module: spec.module,
         roles: spec.roles, options: spec.options || {} });
    await sleep(1800);
    const text = await page.evaluate(() => window.PS_SHELL.projectText());
    await page.context().close();
    return text;
}
async function open(page, text) {
    const r = await page.evaluate(t => window.PS_SHELL.openProjectText(t), text);
    await sleep(1500);
    return r;
}
async function statsTab(page, tab) {
    const vis = await page.evaluate(() => !!Array.from(document.querySelectorAll('[data-st-tab]')).find(e => e.offsetWidth));
    if (!vis) { await page.locator('button[title=Statistics]:visible').first().click(); await sleep(400); }
    const t = page.locator('[data-st-tab="' + tab + '"]:visible').first();
    if (await t.count()) { await t.click(); await sleep(450); }
}
async function pick(page, label, value) {
    await page.evaluate(([l, v]) => {
        const s = Array.from(document.querySelectorAll('[data-st-pane] select'))
            .find(e => e.offsetWidth && e.getAttribute('aria-label') === l);
        if (!s) return;
        s.value = v; s.dispatchEvent(new Event('change', { bubbles: true }));
    }, [label, value]);
    await sleep(700);
}
async function pane(page) {
    return page.evaluate(() => {
        const p = Array.from(document.querySelectorAll('[data-st-pane]')).filter(e => e.offsetWidth)[0];
        if (!p) return null;
        return {
            sels: Object.fromEntries(Array.from(p.querySelectorAll('select')).map(s => [s.getAttribute('aria-label'), s.value])),
            rows: Array.from(p.querySelectorAll('[data-cmp-apa]')).map(r => r.innerText.replace(/\s+/g, ' ').trim()),
            text: p.innerText.replace(/\s+/g, ' ')
        };
    });
}
async function bracketLabels(page) {
    const svg = await page.evaluate(() => {
        const h = document.querySelector('.graphbuilder2-host');
        try { return String(h.__gb2_serializeSvg()); } catch (e) { return ''; }
    });
    return Array.from(svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)).map(m => m[1])
        .filter(t => /^(\*{1,3}|n\.s\.)$/.test(t.trim()));
}
async function place(page, re) {
    await page.evaluate(src => {
        const rx = new RegExp(src);
        document.querySelectorAll('[data-cmp-cb]').forEach(cb => {
            const want = rx.test((cb.getAttribute('aria-label') || '').replace(/^Select comparison: /, ''));
            if (cb.checked !== want) { cb.checked = want; cb.dispatchEvent(new Event('change', { bubbles: true })); }
        });
    }, re);
    await sleep(250);
    await page.locator('[data-st-act="cmpplace"]:visible').first().click();
    await sleep(900);
}

const CROSS = (lowFirst) => {
    const lowA = [0, 1, 2, 3, 4], lowB = [1, 2, 3, 4, 5];
    const hiA = [-15, -5, 5, 15, 25], hiB = [-30, -10, 10, 30, 50];
    const X = lowFirst ? [lowA, lowB] : [hiA, hiB], Y = lowFirst ? [hiA, hiB] : [lowA, lowB];
    const g = [], v = [], s = [];
    for (const [site, [a, b]] of [['X', X], ['Y', Y]]) {
        for (const x of a) { g.push('A'); v.push(String(x)); s.push(site); }
        for (const x of b) { g.push('B'); v.push(String(x)); s.push(site); }
    }
    return { name: 'cross', data: { Group: g, Value: v, Site: s },
             types: { Group: 'nominal', Value: 'continuous', Site: 'nominal' },
             module: 'plotbuilder', roles: { xvar: 'Group', yvar: 'Value', facetVar: 'Site' },
             options: { autoPCorrection: 'holm' } };
};
const THREE = (corr) => ({
    name: 'three', types: { Group: 'nominal', Value: 'continuous' },
    data: { Group: 'AAAAAABBBBBBCCCCCC'.split(''),
            Value: ['1', '2', '3', '4', '5', '6', '3.6', '4.6', '5.6', '6.6', '7.6', '8.6',
                    '2.3', '3.3', '4.3', '5.3', '6.3', '7.3'] },
    module: 'plotbuilder', roles: { xvar: 'Group', yvar: 'Value' },
    options: { autoPCorrection: corr }
});

// ---------------------------------------------------------------- MS-01
console.log('MS-01: a pair across panels does not depend on panel order');
{
    const res = {};
    for (const lowFirst of [true, false]) {
        const page = await boot();
        await open(page, await makeProject(CROSS(lowFirst)));
        await statsTab(page, 'pairs');
        await pick(page, 'Comparisons to show', 'every');
        const p = await pane(page);
        res[lowFirst] = { row: (p.rows.find(r => /^B: X vs Y/.test(r)) || ''), text: p.text };
        await page.context().close();
    }
    const strip = r => r.replace(/-(\d)/g, '$1');   // the contrast's sign follows the order
    ok(/t\(16\) = -?0\.62 \.541/.test(res[true].row),
       'low-spread panel first: B across panels is a pooled t(16) = 0.62, p .541 (' + res[true].row + ')');
    ok(strip(res[true].row) === strip(res[false].row),
       'high-spread panel first: the same t, df, p and Holm p (' + res[false].row + ')');
    ok(/a pair across two panels pools every group of both panels/.test(res[true].text),
       'the footnote says which cells a cross-panel row pools');
}

// ---------------------------------------------------------------- MS-02
console.log('MS-02: a placed subset keeps the table\'s correction family');
for (const corr of ['holm', 'bonferroni', 'fdrBH']) {
    const page = await boot();
    await open(page, await makeProject(THREE(corr)));
    await statsTab(page, 'pairs');
    const p = await pane(page);
    const ab = p.rows.find(r => /^A vs B/.test(r)) || '';
    await place(page, '^A vs B$');
    const placed = await bracketLabels(page);
    const text = await page.evaluate(() => window.PS_SHELL.projectText());
    await open(page, text);
    const reopened = await bracketLabels(page);
    ok(/ \.029 /.test(ab) && !/ \.029 \.029 /.test(ab) && J(placed) === '["n.s."]' && J(reopened) === '["n.s."]',
       corr + ': A vs B (raw .029, adjusted over 3: ' + ((ab.match(/ \.029 (\S+) /) || [])[1]) + ') placed alone stays n.s. (' + J(placed) + ', reopened ' + J(reopened) + ')');
    if (corr === 'holm') {
        await statsTab(page, 'pairs');
        await pick(page, 'Multiple-comparison correction', 'none');
        const none = await bracketLabels(page);
        ok(J(none) === '["*"]', 'control: with Correct set to None the same bracket is starred (' + J(none) + ')');
    }
    await page.context().close();
}

// ---------------------------------------------------------------- MS-04
console.log('MS-04: the Compare pairs test belongs to its chart');
{
    const paired = await makeProject({
        name: 'paired', types: { A: 'continuous', B: 'continuous', C: 'continuous' },
        data: { A: ['1', '2', '3', '4', '5', '6'], B: ['3', '4', '6', '6', '8', '12'], C: ['6', '3', '7', '1', '5', '2'] },
        module: 'rmplotbuilder', roles: { measures: ['A', 'B', 'C'] } });
    const unequal = await makeProject({
        name: 'unequal', types: { Group: 'nominal', Value: 'continuous' },
        data: { Group: Array(6).fill('A').concat(Array(20).fill('B')),
                Value: ['1', '2', '3', '4', '5', '6'].concat(Array.from({ length: 20 }, (_, i) => String(+(1 + 0.2 * i).toFixed(1)))) },
        module: 'plotbuilder', roles: { xvar: 'Group', yvar: 'Value' } });
    const page = await boot();
    await open(page, paired);
    await statsTab(page, 'pairs');
    await pick(page, 'Statistical test', 'wilcoxonSignedRank');
    let p = await pane(page);
    ok(p.sels['Statistical test'] === 'wilcoxonSignedRank', 'setup: Wilcoxon signed-rank picked on the paired project');
    await open(page, unequal);
    await statsTab(page, 'pairs');
    p = await pane(page);
    ok(p && p.sels['Statistical test'] === 'auto' && /Welch t t\(6\.25\) = 0\.74 \.485/.test(p.rows.join('|')),
       'the next project opens on Auto with its Welch row, p .485 (' + J(p && p.rows) + ')');
    await pick(page, 'Statistical test', 'mannWhitneyU');
    const c1 = await page.evaluate(() => window.PS_SHELL.chart().id);
    await page.evaluate(() => { const S = window.PS_SHELL; S.addChart('plotbuilder'); S.setRoles('plotbuilder', { xvar: 'Group', yvar: 'Value' }); });
    await sleep(1500);
    await statsTab(page, 'pairs');
    p = await pane(page);
    ok(p && p.sels['Statistical test'] === 'auto', 'a second chart in the same project starts on Auto (' + (p && p.sels['Statistical test']) + ')');
    await page.evaluate(id => window.PS_SHELL.switchChart(id), c1);
    await sleep(1200);
    await statsTab(page, 'pairs');
    p = await pane(page);
    ok(p && p.sels['Statistical test'] === 'mannWhitneyU' && /MW U/.test(p.rows.join('|')),
       'and the first chart still has its Mann-Whitney pick (' + (p && p.sels['Statistical test']) + ')');
    await page.context().close();

    const noPair = await makeProject({
        name: 'nopair', types: { A: 'continuous', B: 'continuous' },
        data: { A: ['1', '2', '3', '4', '', ''], B: ['', '', '', '', '11', '13'] },
        module: 'rmplotbuilder', roles: { measures: ['A', 'B'] } });
    const page2 = await boot();
    await open(page2, noPair);
    await statsTab(page2, 'pairs');
    p = await pane(page2);
    ok(p && p.rows.length === 0 && 'Statistical test' in p.sels && /fewer than two subjects have both values/.test(p.text),
       'a chart with no computable pair keeps the Test select beside the reason (' + J(p && p.sels) + ')');
    await page2.context().close();
}

// ---------------------------------------------------------------- MS-05
console.log('MS-05: the test guide says what Auto does under a correction');
{
    const src = fs.readFileSync(path.resolve(HERE, '..', '..', 'inst', 'widget', 'graphbuilder2.js'), 'utf8');
    ok(/With a correction on \(Tukey or Dunnett, or Bonferroni, Holm or FDR\), Auto instead runs every independent pair on the pooled error term/.test(src) &&
       /With a multiple-comparison correction on, Auto runs independent pairs as pooled t tests/.test(src),
       'the Test entry and the Which test? card describe the pooled error term under a correction');
}

// ---------------------------------------------------------------- MS-07
console.log('MS-07: Help me choose prefills only the matched occasions');
{
    const page = await boot();
    await page.evaluate(() => window.PS_SHELL.loadTable('extra', ['Week1', 'Week2', 'Age_years'],
        [[11, 13, 48], [12, 14, 45], [13, 16, 49], [14, 16, 43], [15, 18, 47], [16, 22, 44]],
        { Week1: 'continuous', Week2: 'continuous', Age_years: 'continuous' }));
    await sleep(800);
    await page.evaluate(() => window.PS_SHELL.showAnalysisGallery()); await sleep(400);
    await page.locator('[data-analysis-help]').first().click(); await sleep(500);
    if (await page.locator('[data-hmc-mode="variables"]').count()) await page.click('[data-hmc-mode="variables"]');
    for (const c of ['Week1', 'Week2', 'Age_years']) await page.click(`[data-hmc-variable="${c}"]`);
    await sleep(400);
    const head = await page.locator('.ps-hmc-data-result').first().innerText();
    await page.locator('[data-hmc-data-create]').first().click(); await sleep(1200);
    const ch = await page.evaluate(() => { const c = window.PS_SHELL.chart(); return { m: c.module, r: c.roles[c.module] }; });
    ok(ch.m === 'rmplotbuilder' && J(ch.r.measures) === '["Week1","Week2"]',
       'Week1 and Week2 become the occasions and Age_years stays out (' + J(ch.r) + ')');
    ok(/Age_years would remain unassigned/.test(head), 'and the recommendation says so before it is accepted');
    await page.context().close();
}

// ---------------------------------------------------------------- MS-08
console.log('MS-08: the complete-case note separates paired and independent rows');
{
    const text = await makeProject({
        name: 'sites', types: { A: 'continuous', B: 'continuous', C: 'continuous', Site: 'nominal' },
        data: { A: ['1', '2', '3', '4', '5', '6', '5', '6', '7', '8', '9', '10'],
                B: ['3', '4', '6', '6', '8', '12', '3', '5', '8', '9', '12', '17'],
                C: ['6', '3', '7', '1', '', '', '5', '2', '6', '0', '', '1'],
                Site: Array(6).fill('East').concat(Array(6).fill('West')) },
        module: 'rmplotbuilder', roles: { measures: ['A', 'B', 'C'], facetVar: 'Site' } });
    const page = await boot();
    await open(page, text);
    await statsTab(page, 'pairs');
    await pick(page, 'Comparisons to show', 'every');
    await pick(page, 'Multiple-comparison correction', 'holm');
    const p = await pane(page);
    const note = (p.text.match(/With a correction on,.*?can be larger\./) || [''])[0];
    ok(/every paired comparison uses/.test(note) && /independent groups .* use every value each group has/.test(note),
       'paired rows use complete subjects, independent rows every value (' + note.slice(0, 160) + ')');
    await page.context().close();
}

// ---------------------------------------------------------------- MS-09
console.log('MS-09: a project saved before Automatic keeps Greenhouse-Geisser');
{
    const sph = {
        name: 'sph', types: { A: 'continuous', B: 'continuous', C: 'continuous' },
        data: {
            A: ['1.1373', '0.8182', '-0.7408', '0.1202', '-1.4197', '-1.6338', '-0.3038', '-1.3678', '-0.3958', '0.8432', '1.4982', '-0.6067', '0.7752', '0.1093', '-1.0407', '-0.1808', '1.1482', '0.6562', '0.3222', '0.2612'],
            B: ['0.9022', '-0.9817', '0.2803', '-1.2887', '-1.6548', '-1.1708', '0.6593', '-1.6538', '-0.4308', '0.4162', '0.8312', '-0.2597', '0.8832', '1.2133', '1.0192', '0.8973', '0.5893', '0.9673', '-0.7647', '-0.4537'],
            C: ['0.2902', '0.1442', '0.8212', '3.3102', '-0.6808', '1.1622', '0.7442', '0.4612', '1.0822', '0.5932', '-0.4298', '0.2972', '1.8982', '-0.7788', '1.0602', '0.7182', '1.5542', '-0.5588', '1.2422', '0.1522'] },
        module: 'rmplotbuilder', roles: { measures: ['A', 'B', 'C'] } };
    const now = await makeProject(sph);
    const old = JSON.parse(now);
    old.numericalChanges = old.numericalChanges.filter(id => id !== 'rm-sphericity-automatic');
    for (const c of old.project.charts) if (c.options && c.options.rmplotbuilder) delete c.options.rmplotbuilder.rmSphericity;
    const read = async (text) => {
        const page = await boot();
        await open(page, text);
        const toasts = await page.evaluate(() => Array.from(document.querySelectorAll('.ps-toast-item')).map(x => x.innerText).join(' | '));
        await statsTab(page, 'omnibus');
        const p = await pane(page);
        const sv = await page.evaluate(() => (window.PS_SHELL.chart().options.rmplotbuilder || {}).rmSphericity);
        await page.context().close();
        return { toasts, text: p ? p.text : '', sv };
    };
    const o = await read(JSON.stringify(old));
    ok(o.sv === 'gg' && /3\.46 1\.63, 30\.97 \.053/.test(o.text) && /Greenhouse-Geisser-corrected/.test(o.text),
       'the older file reopens on Greenhouse-Geisser: F(1.63, 30.97) = 3.46, p .053 (' + o.sv + ')');
    ok(!/sphericity/i.test(o.toasts), 'and its reopen notice has no sphericity change to report');
    const n = await read(now);
    ok(n.sv !== 'gg' && /3\.46 1\.76, 33\.48 \.048/.test(n.text),
       'control: a file saved now stays on Automatic (Huynh-Feldt here, p .048)');
}

// ---------------------------------------------------------------- MS-10
console.log('MS-10: sparse counts qualify the pairwise tally');
{
    const freq = (outcome, arm) => makeProject({
        name: 'freq', types: { Outcome: 'nominal', Arm: 'nominal' },
        data: { Outcome: outcome, Arm: arm },
        module: 'freqplotbuilder', roles: { var: 'Outcome', groupVar: 'Arm' } });
    const sparse = await freq(['Miss', 'Miss', 'Miss', 'Hit', 'Hit', 'Hit'], ['Red', 'Red', 'Red', 'Blue', 'Blue', 'Blue']);
    const large = await freq(Array(20).fill('Hit').concat(Array(10).fill('Miss'), Array(17).fill('Hit'), Array(13).fill('Miss')),
                             Array(30).fill('Red').concat(Array(30).fill('Blue')));
    for (const [name, text, want] of [['sparse', sparse, true], ['dense', large, false]]) {
        const page = await boot();
        await open(page, text);
        await statsTab(page, 'pairwise');
        const p = await pane(page);
        const rough = /z approximation, rough with these small counts/.test(p ? p.text : '');
        const fisher = /Fisher's exact test on the Chi-square tab needs no such minimum; rely on it rather than this count/.test(p ? p.text : '');
        ok(rough === want && fisher === want,
           name + ': the tally ' + (want ? 'is qualified and points to Fisher\'s exact test' : 'is unqualified (control)') +
           ' (' + (p ? p.text.slice(0, 90) : 'no pane') + ')');
        await page.context().close();
    }
}

ok(pageErrors.length === 0, 'no page errors' + (pageErrors.length ? ' (' + pageErrors[0] + ')' : ''));
await browser.close();
console.log(fail ? `METHOD AUDIT CHECK FAIL (${fail} of ${pass + fail})` : `METHOD AUDIT CHECK PASS (${pass})`);
process.exit(fail ? 1 : 0);
