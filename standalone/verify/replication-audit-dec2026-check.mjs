// Replication audit, Dec 2026 (REP-01 to REP-04), on public data:
//
//   REP-01 (MS-01) warpbreaks faceted by wool, Every pair across panels,
//          Auto + Holm: all 15 raw and adjusted p values are the same when
//          the rows are reordered so the other panel comes first.
//   REP-02 (MS-02) chickwts: meatmeal vs casein placed alone keeps the
//          15-test Holm family (n.s. at .05), placed now or placed by an
//          older build (no recorded family), and after reopening.
//   REP-03 a reversal saved only in the plain option (not in the spec
//          blob) scores alpha the way the chart does: the same alpha as the
//          spec-blob file; unkeyed data keep the unreversed alpha (control).
//   REP-04 after a reversal, an undo and a redo, Reliability never shows
//          the alpha of the previous scoring: it says it is updating until
//          the new one arrives.
//
// Run from the repo root: node standalone/verify/replication-audit-dec2026-check.mjs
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
async function makeProject(spec) {
    const page = await boot();
    await page.evaluate(s => {
        const S = window.PS_SHELL;
        S.loadTable(s.name, s.header, s.rows, s.types);
        S.setModule(s.module);
        S.setRoles(s.module, s.roles);
        for (const k in s.options) window.setOption(k, s.options[k]);
    }, spec);
    await sleep(1800);
    const text = await page.evaluate(() => window.PS_SHELL.projectText());
    await page.context().close();
    return text;
}
async function open(page, text) {
    await page.evaluate(t => window.PS_SHELL.openProjectText(t), text);
    await sleep(1500);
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
async function paneText(page) {
    return page.evaluate(() => {
        const p = Array.from(document.querySelectorAll('[data-st-pane]')).filter(e => e.offsetWidth)[0];
        return p ? p.innerText.replace(/\s+/g, ' ') : '';
    });
}
async function rows(page) {
    return page.evaluate(() => Array.from(document.querySelectorAll('[data-st-pane] [data-cmp-apa]'))
        .filter(e => e.offsetWidth).map(r => r.innerText.replace(/\s+/g, ' ').trim()));
}
async function bracketLabels(page) {
    const svg = await page.evaluate(() => {
        const h = document.querySelector('.graphbuilder2-host');
        try { return String(h.__gb2_serializeSvg()); } catch (e) { return ''; }
    });
    return Array.from(svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)).map(m => m[1])
        .filter(t => /^(\*{1,3}|n\.s\.)$/.test(t.trim()));
}

// ---------------------------------------------------------------- REP-01
console.log('REP-01: reordering rows does not change any cross-panel result');
{
    const breaks = [26, 30, 54, 25, 70, 52, 51, 26, 67, 18, 21, 29, 17, 12, 18, 35, 30, 36, 36, 21, 24, 18, 10, 43, 28, 15, 26,
                    27, 14, 29, 19, 29, 31, 41, 20, 44, 42, 26, 19, 16, 39, 28, 21, 39, 29, 20, 21, 24, 17, 13, 15, 15, 16, 28];
    const base = breaks.map((b, i) => [String(b), i < 27 ? 'A' : 'B', ['L', 'M', 'H'][Math.floor((i % 27) / 9)]]);
    const spec = r => ({ name: 'warpbreaks', header: ['breaks', 'wool', 'tension'], rows: r,
        types: { breaks: 'continuous', wool: 'nominal', tension: 'nominal' }, module: 'plotbuilder',
        roles: { xvar: 'tension', yvar: 'breaks', facetVar: 'wool' }, options: { autoPCorrection: 'holm' } });
    const out = [];
    for (const r of [base, base.slice().reverse()]) {
        const page = await boot();
        await open(page, await makeProject(spec(r)));
        await statsTab(page, 'pairs');
        await pick(page, 'Comparisons to show', 'every');
        // Each row reduced to {pair, |t|, df, p, p (Holm)}, order-free.
        const norm = (await rows(page)).map(s => {
            const m = s.match(/^(.*?) (pooled t|Welch t) t\(([\d.]+)\) = (-?[\d.]+) (\S+(?: \.\d+)?) (\S+(?: \.\d+)?) d/);
            if (!m) return s;
            const lab = m[1].replace(/^(\w+): (\w+) vs (\w+)$/, (_, c, a, b) => c + ': ' + [a, b].sort().join(' vs '))
                .replace(/^(\w+) \[(\w+)\] vs (\w+) \[(\w+)\]$/, (_, a, pa, b, pb) => [a + '[' + pa + ']', b + '[' + pb + ']'].sort().join(' vs '))
                .replace(/^(\w+) vs (\w+)$/, (_, a, b) => [a, b].sort().join(' vs '));
            return lab + ' | ' + m[3] + ' | ' + Math.abs(+m[4]).toFixed(2) + ' | ' + m[5] + ' | ' + m[6];
        }).sort();
        out.push(norm);
        await page.context().close();
    }
    ok(out[0].length === 15, 'fifteen comparisons listed (' + out[0].length + ')');
    const diff = out[0].filter((x, i) => x !== out[1][i]);
    ok(diff.length === 0, 'every raw and Holm p is identical after the reorder' + (diff.length ? ' (' + J(diff.slice(0, 2)) + ' vs ' + J(out[1].filter(x => !out[0].includes(x)).slice(0, 2)) + ')' : ''));
    const lrow = out[0].find(x => /^L: A vs B/.test(x)) || '';
    ok(/\| 48 \|/.test(lrow), 'L across the wool panels pools both panels (df 48: ' + lrow + ')');
}

// ---------------------------------------------------------------- REP-02
console.log('REP-02: a single placed bracket keeps the 15-test family');
{
    const w = [179, 160, 136, 227, 217, 168, 108, 124, 143, 140, 309, 229, 181, 141, 260, 203, 148, 169, 213, 257, 244, 271,
               243, 230, 248, 327, 329, 250, 193, 271, 316, 267, 199, 171, 158, 248, 423, 340, 392, 339, 341, 226, 320, 295,
               334, 322, 297, 318, 325, 257, 303, 315, 380, 153, 263, 242, 206, 344, 258, 368, 390, 379, 260, 404, 318, 352,
               359, 216, 222, 283, 332];
    const feeds = [['horsebean', 10], ['linseed', 12], ['soybean', 14], ['sunflower', 12], ['meatmeal', 11], ['casein', 12]];
    const f = []; for (const [n, k] of feeds) for (let i = 0; i < k; i++) f.push(n);
    const text = await makeProject({ name: 'chickwts', header: ['weight', 'feed'], rows: w.map((x, i) => [String(x), f[i]]),
        types: { weight: 'continuous', feed: 'nominal' }, module: 'plotbuilder',
        roles: { xvar: 'feed', yvar: 'weight' }, options: { autoPCorrection: 'holm' } });
    const page = await boot();
    await open(page, text);
    await statsTab(page, 'pairs');
    const row = (await rows(page)).find(r => /^meatmeal vs casein/.test(r)) || '';
    await page.evaluate(() => {
        document.querySelectorAll('[data-cmp-cb]').forEach(cb => {
            const want = /meatmeal vs casein$/.test(cb.getAttribute('aria-label') || '');
            if (cb.checked !== want) { cb.checked = want; cb.dispatchEvent(new Event('change', { bubbles: true })); }
        });
    });
    await sleep(250);
    await page.locator('[data-st-act="cmpplace"]:visible').first().click();
    await sleep(900);
    const placed = await bracketLabels(page);
    const saved = JSON.parse(await page.evaluate(() => window.PS_SHELL.projectText()));
    await open(page, JSON.stringify(saved));
    const reopened = await bracketLabels(page);
    // As an older build wrote it: no recorded family on the bracket.
    for (const c of saved.project.charts) {
        const o = c.options && c.options.plotbuilder;
        if (o && typeof o.annotationsJson === 'string')
            o.annotationsJson = JSON.stringify(JSON.parse(o.annotationsJson).map(a => { delete a.autoPFamily; return a; }));
    }
    await open(page, JSON.stringify(saved));
    const legacy = await bracketLabels(page);
    ok(/ \.182 /.test(' ' + row + ' ') || /\.18\d? /.test(row), 'setup: the table gives meatmeal vs casein Holm p .182 (' + row + ')');
    ok(J(placed) === '["n.s."]' && J(reopened) === '["n.s."]',
       'placed alone it is n.s., and after reopening (' + J(placed) + ', ' + J(reopened) + ')');
    ok(J(legacy) === '["n.s."]', 'a bracket placed by an older build (no family recorded) is n.s. too (' + J(legacy) + ')');
    await page.context().close();
}

// ---------------------------------------------------------------- REP-03 / REP-04
// Five six-point items, A1 worded the other way round.
const N = 40, survey = [];
for (let i = 0; i < N; i++) {
    const t = 1 + ((i * 37) % 6);                          // trait level 1..6
    const j = k => Math.min(6, Math.max(1, t + (((i * (k + 3) * 13) % 5) - 2 > 1 ? 1 : (((i * (k + 3) * 13) % 5) - 2 < -1 ? -1 : 0))));
    survey.push([String(7 - j(0)), String(j(1)), String(j(2)), String(j(3)), String(j(4))]);
}
const ITEMS = ['A1', 'A2', 'A3', 'A4', 'A5'];
const sv = rev => makeProject({ name: 'survey', header: ITEMS, rows: survey,
    types: Object.fromEntries(ITEMS.map(x => [x, 'continuous'])), module: 'likertplotbuilder',
    roles: { items: ITEMS }, options: { graphType: 'likertmeans' } });
const alphaOf = async (page) => {
    await statsTab(page, 'alpha');
    const t = await paneText(page);
    const m = t.match(/ITEMS COMPLETE N (-?\.\d+|-?\d\.\d+) /);
    return { a: m ? m[1] : null, warn: /runs against the other items/.test(t), pending: /Updating Cronbach/.test(t), t: t.slice(0, 80) };
};
console.log('REP-03: a reversal kept only in the plain option scores alpha too');
{
    // The checkbox writes both the plain option and the spec blob (the
    // audit's survey-spec.pand); the audit's survey.pand has the plain
    // option alone.
    const unkeyed = await sv(false);
    const specFile = JSON.parse(unkeyed);
    const o = specFile.project.charts[0].options.likertplotbuilder;
    const cs = JSON.parse(o.chartSpec || '{}'); cs.likertReverseItems = ['A1'];
    o.chartSpec = JSON.stringify(cs); o.likertReverseItems = ['A1'];
    const plain = JSON.parse(unkeyed);
    plain.project.charts[0].options.likertplotbuilder.likertReverseItems = ['A1'];
    const res = {};
    for (const [k, f] of [['spec', JSON.stringify(specFile)], ['plain', JSON.stringify(plain)], ['unkeyed', unkeyed]]) {
        const page = await boot();
        await open(page, f);
        res[k] = await alphaOf(page);
        // The chart reverses the A1 mean when it draws it and marks the
        // label "A1 (R)".
        res[k].label = await page.evaluate(() => Array.from(document.querySelectorAll('#psroot svg text'))
            .map(t => t.textContent).filter(t => /^A1\b/.test(t)).join('|'));
        await page.context().close();
    }
    ok(res.spec.a && res.plain.a === res.spec.a && !res.plain.warn,
       'plain-option reversal: alpha ' + res.plain.a + ' equals the spec-blob file\'s ' + res.spec.a + ', with no reversed-item warning');
    ok(res.plain.label === 'A1 (R)' && res.spec.label === 'A1 (R)' && res.unkeyed.label === 'A1',
       'the chart marks A1 reversed in both files and not in the unkeyed one (' + [res.plain.label, res.spec.label, res.unkeyed.label].join(', ') + ')');
    ok(res.unkeyed.a && res.unkeyed.a !== res.spec.a && res.unkeyed.warn,
       'control: unkeyed data keep the lower alpha ' + res.unkeyed.a + ' and the warning');
}
console.log('REP-04: Reliability never shows the previous scoring\'s alpha');
{
    // The unkeyed alpha is read on its own page: with Statistics open, a
    // click on an item label does not bring up the item panel.
    const unkeyedText = await sv(false);
    const p0 = await boot();
    await open(p0, unkeyedText);
    const before = await alphaOf(p0);
    await p0.context().close();
    const page = await boot();
    await open(page, unkeyedText);
    await page.locator('#psroot svg text').filter({ hasText: /^A1$/ }).first().click();
    await sleep(500);
    await page.locator('input[data-field=tx-lk-reverse]').first().click();
    const seen = [];
    const watch = async (tag) => {
        const early = await alphaOf(page);
        await sleep(3000);
        const late = await alphaOf(page);
        seen.push({ tag, early: early.pending ? 'pending' : early.a, late: late.a });
        return early.pending || early.a === late.a;
    };
    const r1 = await watch('reverse');
    await page.evaluate(() => window.PS_SHELL.runCommand('undo'));
    const r2 = await watch('undo');
    await page.evaluate(() => window.PS_SHELL.runCommand('redo'));
    const r3 = await watch('redo');
    ok(r1 && r2 && r3 && seen[0].late !== before.a && seen[1].late === before.a,
       'reverse, undo and redo each show "updating" or the new value, never the old one (' + J(seen) + ')');
    await page.context().close();
}

ok(pageErrors.length === 0, 'no page errors' + (pageErrors.length ? ' (' + pageErrors[0] + ')' : ''));
await browser.close();
console.log(fail ? `REPLICATION AUDIT CHECK FAIL (${fail} of ${pass + fail})` : `REPLICATION AUDIT CHECK PASS (${pass})`);
process.exit(fail ? 1 : 0);
