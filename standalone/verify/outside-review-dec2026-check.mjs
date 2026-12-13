// outside-review-dec2026-check.mjs - the six findings of the Dec 2026
// outside review (an issue guide from another model, verified against the
// code before fixing). One case per finding, each written to fail on the
// parent release/2026-12-04-next and pass with the fix:
//   01 a correlation method picked on Chart 2 must not reach Chart 1 when
//      Chart 1 is drawn inside the 4 s method guard (and Chart 2 keeps it);
//   02 tie-free perfect ranks take Spearman's exact p on the FIRST render
//      after the switch (n = 3..6: .333, .083, .017, .003), not p = 0;
//   03 editing the paste box after a preview hides Import data, and Import
//      can never adopt the stale preview; re-previewing brings it back;
//   04 a typed step of 2.5 labels its ticks 0 / 2.5 / 5.0 / 7.5 on screen
//      and in the exported SVG (it printed 0 / 3 / 5 / 8);
//   05 a reversed numeric item with a gap in its codes (1, 2, 5) puts all
//      of B = [2, 2, 2, 2] at 4 in the bars, matching its mean of 4;
//   06 literal inch marks (62") stay in their cell: four records stay four.
// Follow-ups found while fixing them:
//   07 a chart title committed on Chart 1 must not show (or export) on
//      Chart 2 opened inside the engine's 4 s title guard;
//   08 a quote that opens a field and is never closed is reported in the
//      import preview with its line, instead of silently eating the rest.
// From the reviewer's second pass (timing, against build 720a23e):
//   09 a method picked in one PROJECT must not reach the next project opened
//      inside the 4 s window, though both first charts are "c1";
//   10 reversing a Likert item through its checkbox and exporting at once
//      already puts B (R) at 4 with 4 in the legend; taking it off again
//      puts it back at 2 with no 4, also at once.
//
// Usage: node standalone/verify/outside-review-dec2026-check.mjs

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
    return { ctx, page };
}

// Shared in-page helpers for the correlation cases.
const CORR_HELPERS = `
  window.__or = {
    s: ms => new Promise(r => setTimeout(r, ms)),
    click(el) {
      el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
      el.click();
    },
    methodSelect() {
      return [...document.querySelectorAll('.graphbuilder2-host select')]
        .find(el => [...el.options].some(o => o.value === 'spearman'));
    },
    async openStats() {
      if (window.__or.methodSelect()) return true;
      const btn = document.querySelector('.graphbuilder2-host button[title="Statistics"]');
      if (btn) { window.__or.click(btn); await window.__or.s(700); }
      return !!window.__or.methodSelect();
    },
    pick(meth) {
      const sel = window.__or.methodSelect();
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
    }
  };`;

// ---- 01: the method guard stays with the chart that set it ----
{
    const { ctx, page } = await boot();
    await page.addScriptTag({ content: CORR_HELPERS });
    const r = await page.evaluate(async () => {
        const O = window.__or, S = window.PS_SHELL;
        const A = [1, 2, 3, 4, 5, 6], B = [1, 2, 3, 5, 4, 100];
        S.loadTable('switch', ['A', 'B'], A.map((v, i) => [v, B[i]]), { A: 'continuous', B: 'continuous' });
        S.setModule('corrplotbuilder');
        S.setRoles('corrplotbuilder', { vars: ['A', 'B'] });
        await O.s(1200);
        const id1 = S.chart().id;
        S.addChart('corrplotbuilder');
        S.setRoles('corrplotbuilder', { vars: ['A', 'B'] });
        await O.s(1200);
        const id2 = S.chart().id;
        if (!(await O.openStats())) return { error: 'no method select on chart 2' };
        O.pick('spearman');
        await O.s(150);
        const c2 = O.pair();
        S.switchChart(id1);
        await O.s(600);
        const c1 = O.pair();
        const svg1 = O.svg();
        // Back to chart 2 at once: it must still read Spearman.
        S.switchChart(id2);
        await O.s(600);
        const c2back = O.pair();
        // After the window, chart 1 is still Pearson and chart 2 Spearman.
        await O.s(4500);
        S.switchChart(id1); await O.s(600);
        const c1late = O.pair();
        S.switchChart(id2); await O.s(600);
        const c2late = O.pair();
        return { c2, c1, c2back, c1late, c2late, svgHas94: /0?\.94\b/.test(svg1), svgHas68: /0?\.68\b/.test(svg1), svgLen: svg1.length };
    });
    if (r.error) ok(false, '01: ' + r.error);
    else {
        ok(r.c2.method === 'spearman' && Math.abs(r.c2.r - 0.942857) < 1e-4, '01: chart 2 switches to Spearman, rho .943 (' + JSON.stringify(r.c2) + ')');
        ok(r.c1.method !== 'spearman' && Math.abs(r.c1.r - 0.678518) < 1e-5, '01: chart 1 drawn inside the window stays Pearson, r .68 (' + JSON.stringify(r.c1) + ')');
        ok(r.svgLen > 0 && !r.svgHas94, '01: chart 1\'s exported SVG does not carry chart 2\'s .94 (svg ' + r.svgLen + ' chars, .68 present: ' + r.svgHas68 + ')');
        ok(r.c2back.method === 'spearman' && Math.abs(r.c2back.r - 0.942857) < 1e-4, '01: chart 2 keeps Spearman when it comes straight back (' + JSON.stringify(r.c2back) + ')');
        ok(r.c1late.method !== 'spearman' && r.c2late.method === 'spearman', '01: after the window chart 1 is Pearson and chart 2 Spearman (' + r.c1late.method + ', ' + r.c2late.method + ')');
    }
    await ctx.close();
}

// ---- 02: perfect ranks take the exact Spearman p on the first render ----
{
    const { ctx, page } = await boot();
    await page.addScriptTag({ content: CORR_HELPERS });
    // cor.test(1:n, (1:n) * 10, method = "spearman", exact = TRUE)$p.value
    // = 2 / n!, and the descending case is the same.
    const want = { 3: 2 / 6, 4: 2 / 24, 5: 2 / 120, 6: 2 / 720 };
    for (const dir of ['ascending', 'descending']) {
        for (const n of [3, 4, 5, 6]) {
            const r = await page.evaluate(async ({ n, dir }) => {
                const O = window.__or, S = window.PS_SHELL;
                const A = [], B = [];
                for (let i = 1; i <= n; i++) { A.push(i); B.push(dir === 'ascending' ? i * 10 : (n + 1 - i) * 10); }
                S.loadTable('ranks' + n + dir, ['A', 'B'], A.map((v, i) => [v, B[i]]), { A: 'continuous', B: 'continuous' });
                S.setModule('corrplotbuilder');
                S.setRoles('corrplotbuilder', { vars: ['A', 'B'] });
                await O.s(1000);
                if (!(await O.openStats())) return { error: 'no method select' };
                O.pick('pearson'); await O.s(4300);
                O.pick('spearman');
                await O.s(80);
                const first = O.pair();
                await O.s(4500);
                const settled = O.pair();
                return { first, settled };
            }, { n, dir });
            if (r.error) { ok(false, '02 n=' + n + ': ' + r.error); continue; }
            const pw = want[n];
            ok(r.first.method === 'spearman' && Math.abs(Math.abs(r.first.r) - 1) < 1e-12 && Math.abs(r.first.p - pw) < 1e-9,
                '02 ' + dir + ' n=' + n + ': the first Spearman render has rho ' + (dir === 'ascending' ? '1' : '-1') + ' and p ' + pw.toFixed(4) + ' (' + JSON.stringify(r.first) + ')');
            ok(Math.abs(r.settled.p - pw) < 1e-9, '02 ' + dir + ' n=' + n + ': the redraw agrees (' + JSON.stringify(r.settled) + ')');
        }
    }
    await ctx.close();
}

// ---- 03: an edited paste box makes its preview stale ----
{
    const { ctx, page } = await boot();
    const st = () => page.evaluate(() => ({
        importShown: document.getElementById('ps-import-use').style.display !== 'none',
        stale: document.getElementById('ps-import-preview').getAttribute('data-stale') === 'true',
        msg: document.getElementById('ps-loader-msg').textContent,
        summary: (document.querySelector('#ps-import-preview .ps-import-summary') || { textContent: '' }).textContent.replace(/\s+/g, ' ').trim()
    }));
    await page.evaluate(() => { const b = document.getElementById('ps-welcome-paste'); if (b) b.click(); });
    await page.waitForTimeout(300);
    const opened = await page.evaluate(() => getComputedStyle(document.getElementById('ps-loader')).display !== 'none');
    if (!opened) await page.evaluate(() => { document.getElementById('ps-load') && document.getElementById('ps-load').click(); });
    await page.waitForTimeout(300);
    await page.fill('#ps-paste', 'Group,Score\nA,10\nB,20\n');
    await page.click('#ps-paste-use'); await page.waitForTimeout(300);
    let s = await st();
    ok(s.importShown && !s.stale && /2 rows/.test(s.summary), '03: a fresh preview offers Import data (' + s.summary + ')');
    await page.fill('#ps-paste', 'Group,Score\nA,10\nB,29\nC,33\n'); await page.waitForTimeout(200);
    s = await st();
    ok(!s.importShown && s.stale && /changed since this preview/.test(s.msg), '03: editing the box hides Import data, dims the preview and says why (' + s.msg + ')');
    // Even a forced click cannot adopt the stale rows.
    await page.evaluate(() => { const b = document.getElementById('ps-import-use'); b.style.display = ''; b.click(); });
    await page.waitForTimeout(400);
    const stillOpen = await page.evaluate(() => getComputedStyle(document.getElementById('ps-loader')).display !== 'none');
    ok(stillOpen, '03: a forced Import click on the stale preview adopts nothing (loader still open)');
    if (stillOpen) {
    // Same value count, one value changed: still stale.
    await page.fill('#ps-paste', 'Group,Score\nA,10\nB,21\n'); await page.waitForTimeout(200);
    s = await st();
    ok(!s.importShown && s.stale, '03: changing one value without adding rows is stale too');
    // Typing back to the previewed text makes it current again.
    await page.fill('#ps-paste', 'Group,Score\nA,10\nB,20\n'); await page.waitForTimeout(200);
    s = await st();
    ok(s.importShown && !s.stale && s.msg === '', '03: restoring the previewed text brings Import data back');
    // Edit, re-preview, import: the edited values land.
    await page.fill('#ps-paste', 'Group,Score\nA,10\nB,29\nC,33\n');
    await page.click('#ps-paste-use'); await page.waitForTimeout(300);
    s = await st();
    ok(s.importShown && !s.stale && /3 rows/.test(s.summary), '03: Preview again reads the edits (' + s.summary + ')');
    await page.click('#ps-import-use'); await page.waitForTimeout(900);
    const csv = await page.evaluate(() => { try { return window.PS_SHELL.tableToCsv(window.PS_SHELL.project.table); } catch (e) { return 'ERR ' + e; } });
    ok(/B,29/.test(csv) && /C,33/.test(csv) && !/B,20/.test(csv), '03: the imported table has B = 29 and C = 33 (' + JSON.stringify(csv.slice(0, 60)) + ')');
    }
    await ctx.close();
}

// ---- 04: fractional steps keep their fractions in the labels ----
{
    const { ctx, page } = await boot();
    const r = await page.evaluate(async () => {
        const s = ms => new Promise(r => setTimeout(r, ms));
        const S = window.PS_SHELL;
        S.loadTable('axis', ['Group', 'Score'], [['A', 2], ['A', 3], ['B', 7], ['B', 8]], { Group: 'nominal', Score: 'continuous' });
        const out = {};
        for (const step of [2.5, 1.25, 2]) {
            S.chart().options.plotbuilder = { chartSpec: JSON.stringify({
                yMinOverride: true, yMaxOverride: true, yIntervalOverride: true,
                yMin: 0, yMax: 9, yInterval: step }) };
            S.setRoles('plotbuilder', { xvar: 'Group', yvar: 'Score' });
            S.setModule('plotbuilder');
            await s(1200);
            const host = document.querySelector('.graphbuilder2-host');
            const texts = [...document.querySelectorAll('#psroot svg text')].map(t => t.textContent.trim());
            let svg = '';
            try { svg = String(host.__gb2_serializeSvg()); } catch (e) {}
            const svgTexts = [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(m => m[1].trim());
            out[step] = { texts, svgTexts, data: { yInterval: window.gb2_undo.getData().yInterval } };
        }
        return out;
    });
    const want = { 2.5: ['0', '2.5', '5.0', '7.5'], 1.25: ['0', '1.25', '2.50', '3.75', '5.00', '6.25', '7.50', '8.75'], 2: ['0', '2', '4', '6', '8'] };
    for (const step of Object.keys(want)) {
        const got = r[step];
        const onScreen = want[step].every(w => got.texts.includes(w));
        const inSvg = want[step].every(w => got.svgTexts.includes(w));
        ok(onScreen, '04 step ' + step + ': on-screen ticks read ' + want[step].join(' / ') + ' (step ' + got.data.yInterval + '; saw ' + got.texts.filter(t => /^-?\d+(\.\d+)?$/.test(t)).join(' ') + ')');
        ok(inSvg, '04 step ' + step + ': exported SVG ticks read the same (' + got.svgTexts.filter(t => /^-?\d+(\.\d+)?$/.test(t)).join(' ') + ')');
    }
    ok(!r['2.5'].texts.includes('3') && !r['2.5'].texts.includes('8'), '04 step 2.5: no rounded 3 / 8 labels remain');
    await ctx.close();
}

// ---- 05: reversed codes with a gap agree with the item mean ----
{
    const { ctx, page } = await boot();
    const r = await page.evaluate(async () => {
        const s = ms => new Promise(r => setTimeout(r, ms));
        const S = window.PS_SHELL;
        const A = [1, 2, 2, 5], B = [2, 2, 2, 2];
        S.loadTable('lk', ['A', 'B'], A.map((v, i) => [v, B[i]]), { A: 'continuous', B: 'continuous' });
        const res = {};
        for (const rev of [true, false]) {
            S.chart().options.likertplotbuilder = { graphType: 'likertdiverging',
                chartSpec: JSON.stringify({ likertReverseItems: rev ? ['B'] : [] }) };
            S.setRoles('likertplotbuilder', { items: ['A', 'B'] });
            S.setModule('likertplotbuilder');
            await s(1200);
            const p = S.buildPayload().payload || S.buildPayload();
            const segs = [...document.querySelectorAll('#psroot [data-role="likert-seg"][data-item="B"]')]
                .map(e => ({ level: e.getAttribute('data-level'), pct: Number(e.getAttribute('data-pct')) }))
                .filter(x => x.pct > 0);
            const mB = (p.likertMeans || []).find(m => m.item === 'B') || {};
            res[rev ? 'rev' : 'plain'] = { levels: p.likertLevels, codes: p.likertCodes, segs, meanRaw: mB.mean };
        }
        return res;
    });
    ok(JSON.stringify(r.rev.levels) === JSON.stringify(['1', '2', '4', '5']), '05: reversing adds the reflected code 4 to the scale (' + JSON.stringify(r.rev.levels) + ')');
    ok(r.rev.segs.length === 1 && r.rev.segs[0].level === '4' && Math.abs(r.rev.segs[0].pct - 100) < 1e-6, '05: B (R) puts 100% at 4 (' + JSON.stringify(r.rev.segs) + ')');
    ok(Math.abs((r.rev.meanRaw || 0) - 2) < 1e-9, '05: the raw mean shipped for B stays 2 (the chart reflects it to 4)');
    ok(JSON.stringify(r.plain.levels) === JSON.stringify(['1', '2', '5']) && r.plain.segs.length === 1 && r.plain.segs[0].level === '2', '05: with reversal off the scale and bars are the original ones (' + JSON.stringify(r.plain) + ')');
    await ctx.close();
}

// ---- 06: literal inch marks stay in their cell ----
{
    const { ctx, page } = await boot();
    const cases = await page.evaluate(() => {
        const S = window.PS_SHELL;
        const run = (text, delim) => { try { return S.parseTableText(text, delim || 'auto', true, 0); } catch (e) { return { error: String(e) }; } };
        const rows = p => p && p.rows ? p.rows.map(r => r.slice()) : null;
        return {
            inchLF: rows(run('ID\tHeight\n1\t62"\n2\t66"\n3\t70"\n4\t71"\n')),
            inchCRLF: rows(run('ID\tHeight\r\n1\t62"\r\n2\t66"\r\n3\t70"\r\n4\t71"\r\n')),
            escaped: rows(run('name,quote\na,"she said ""hi"""\nb,plain\n')),
            multiline: rows(run('id,note\n1,"line one\nline two"\n2,x\n')),
            quotedDelim: rows(run('id,label\n1,"a, b"\n2,c\n'))
        };
    });
    const four = [['1', '62"'], ['2', '66"'], ['3', '70"'], ['4', '71"']];
    ok(JSON.stringify(cases.inchLF) === JSON.stringify(four), '06: four inch-mark records stay four, LF (' + JSON.stringify(cases.inchLF) + ')');
    ok(JSON.stringify(cases.inchCRLF) === JSON.stringify(four), '06: and with CRLF line endings (' + JSON.stringify(cases.inchCRLF) + ')');
    ok(JSON.stringify(cases.escaped) === JSON.stringify([['a', 'she said "hi"'], ['b', 'plain']]), '06: escaped quotes in a quoted field still unescape (' + JSON.stringify(cases.escaped) + ')');
    ok(JSON.stringify(cases.multiline) === JSON.stringify([['1', 'line one\nline two'], ['2', 'x']]), '06: a quoted field still carries an embedded line break (' + JSON.stringify(cases.multiline) + ')');
    ok(JSON.stringify(cases.quotedDelim) === JSON.stringify([['1', 'a, b'], ['2', 'c']]), '06: a quoted field still carries the delimiter (' + JSON.stringify(cases.quotedDelim) + ')');
    await ctx.close();
}

// ---- 07: a just-committed title stays on its own chart ----
{
    const { ctx, page } = await boot();
    await page.evaluate(async () => {
        const s = ms => new Promise(r => setTimeout(r, ms)); const S = window.PS_SHELL;
        S.loadTable('t', ['g', 'y'], [['A', 1], ['A', 2], ['B', 5], ['B', 6]], { g: 'nominal', y: 'continuous' });
        S.setModule('plotbuilder'); S.setRoles('plotbuilder', { xvar: 'g', yvar: 'y' }); await s(1000);
        window.__id1 = S.chart().id;
        S.addChart('plotbuilder'); S.setRoles('plotbuilder', { xvar: 'g', yvar: 'y' }); await s(1000);
        window.__id2 = S.chart().id;
        S.switchChart(window.__id1); await s(1000);
    });
    const zone = page.locator('.graphbuilder2-host div', { hasText: /^Click to add title$/ }).last();
    await zone.click({ force: true }); await page.waitForTimeout(300);
    await page.keyboard.type('Leaky title'); await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    const r = await page.evaluate(async () => {
        const s = ms => new Promise(r => setTimeout(r, ms)); const S = window.PS_SHELL;
        const t1 = window.gb2_undo.getData().chartTitle;
        S.switchChart(window.__id2); await s(500);
        const d2 = window.gb2_undo.getData().chartTitle;
        const host = document.querySelector('.graphbuilder2-host');
        let svg = ''; try { svg = String(host.__gb2_serializeSvg()); } catch (e) {}
        S.switchChart(window.__id1); await s(500);
        const back1 = window.gb2_undo.getData().chartTitle;
        return { t1, d2, svgLeak: svg.includes('Leaky'), back1 };
    });
    ok(r.t1 === 'Leaky title', '07: the title lands on chart 1 (' + r.t1 + ')');
    ok(!r.d2 && !r.svgLeak, '07: chart 2 opened inside the guard window shows and exports no such title (' + JSON.stringify(r.d2) + ', svg ' + r.svgLeak + ')');
    ok(r.back1 === 'Leaky title', '07: chart 1 still has it when it comes back (' + r.back1 + ')');
    await ctx.close();
}

// ---- 08: an unclosed opening quote is reported, not swallowed ----
{
    const { ctx, page } = await boot();
    const r = await page.evaluate(() => {
        const S = window.PS_SHELL;
        const run = t => { const p = S.parseTableText(t, 'auto', true, 0); return p ? { rows: p.rows.length, line: p.unclosedQuoteLine } : null; };
        return {
            stray: run('id,label\n1,a\n2,"oops\n3,c\n4,d\n'),
            fine: run('id,note\n1,"line one\nline two"\n2,x\n'),
            inch: run('ID\tHeight\n1\t62"\n2\t66"\n')
        };
    });
    ok(r.stray && r.stray.line === 3, '08: a quote opened on line 3 and never closed is reported with its line (' + JSON.stringify(r.stray) + ')');
    ok(r.fine && !r.fine.line && r.fine.rows === 2, '08: a properly closed multiline field reports nothing (' + JSON.stringify(r.fine) + ')');
    ok(r.inch && !r.inch.line && r.inch.rows === 2, '08: inch marks after data report nothing (' + JSON.stringify(r.inch) + ')');
    await page.evaluate(() => { const b = document.getElementById('ps-welcome-paste'); if (b) b.click(); });
    await page.waitForTimeout(300);
    const opened = await page.evaluate(() => getComputedStyle(document.getElementById('ps-loader')).display !== 'none');
    if (!opened) await page.evaluate(() => { document.getElementById('ps-load') && document.getElementById('ps-load').click(); });
    await page.waitForTimeout(300);
    await page.fill('#ps-paste', 'id,label\n1,a\n2,"oops\n3,c\n4,d\n');
    await page.click('#ps-paste-use'); await page.waitForTimeout(300);
    const note = await page.evaluate(() => { const w = document.querySelector('#ps-import-preview [data-import-warning="unclosed-quote"]'); return w ? w.textContent : ''; });
    ok(/line 3 is never closed/.test(note), '08: the preview says so (' + note.trim() + ')');
    await ctx.close();
}

// ---- 09: a method guard does not cross into another project ----
{
    const { ctx, page } = await boot();
    await page.addScriptTag({ content: CORR_HELPERS });
    const r = await page.evaluate(async () => {
        const O = window.__or, S = window.PS_SHELL;
        const A = [1, 2, 3, 4, 5, 6], B = [1, 2, 3, 5, 4, 100];
        // The target project: one Pearson correlation matrix, saved.
        S.loadTable('target', ['A', 'B'], A.map((v, i) => [v, B[i]]), { A: 'continuous', B: 'continuous' });
        S.setModule('corrplotbuilder'); S.setRoles('corrplotbuilder', { vars: ['A', 'B'] });
        await O.s(1200);
        const targetText = S.projectText();
        const targetId = S.chart().id;
        // The start project: same shape, its own first chart, Spearman picked.
        S.loadTable('start', ['A', 'B'], A.map((v, i) => [v, B[i]]), { A: 'continuous', B: 'continuous' });
        S.setModule('corrplotbuilder'); S.setRoles('corrplotbuilder', { vars: ['A', 'B'] });
        await O.s(1200);
        const startId = S.chart().id;
        if (!(await O.openStats())) return { error: 'no method select' };
        O.pick('spearman');
        await O.s(150);
        const start = O.pair();
        const res = S.openProjectText(targetText);
        await O.s(700);
        const opened = O.pair();
        const svg = O.svg();
        await O.s(4500);
        S.switchChart(S.chart().id); await O.s(700);
        const later = O.pair();
        return { targetId, startId, start, res, opened, later, svg94: /0?\.94\b/.test(svg), svg68: /0?\.68\b/.test(svg) };
    });
    if (r.error) ok(false, '09: ' + r.error);
    else {
        ok(r.start.method === 'spearman', '09: the start project switches to Spearman (' + JSON.stringify(r.start) + '; chart ids ' + r.startId + ' / ' + r.targetId + ')');
        ok(r.opened.method !== 'spearman' && Math.abs(r.opened.r - 0.678518) < 1e-5, '09: the project opened inside the window shows its own Pearson .68 (' + JSON.stringify(r.opened) + ')');
        ok(!r.svg94 && r.svg68, '09: its SVG carries .68, not .94');
        ok(r.later.method !== 'spearman' && Math.abs(r.later.r - 0.678518) < 1e-5, '09: and still after a redraw (' + JSON.stringify(r.later) + ')');
    }
    await ctx.close();
}

// ---- 10: reversing through the checkbox exports the new scale at once ----
{
    const { ctx, page } = await boot();
    await page.evaluate(async () => {
        const s = ms => new Promise(r => setTimeout(r, ms)); const S = window.PS_SHELL;
        const A = [1, 2, 2, 5], B = [2, 2, 2, 2];
        S.loadTable('lk2', ['A', 'B'], A.map((v, i) => [v, B[i]]), { A: 'continuous', B: 'continuous' });
        S.chart().options.likertplotbuilder = { graphType: 'likertdiverging' };
        S.setRoles('likertplotbuilder', { items: ['A', 'B'] });
        S.setModule('likertplotbuilder');
        await s(1500);
    });
    const read = () => page.evaluate(() => {
        const host = document.querySelector('.graphbuilder2-host');
        let svg = ''; try { svg = String(host.__gb2_serializeSvg()); } catch (e) {}
        const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
        const segs = [...doc.querySelectorAll('[data-role="likert-seg"][data-item="B"]')]
            .map(e => ({ level: e.getAttribute('data-level'), pct: Number(e.getAttribute('data-pct')) }))
            .filter(x => x.pct > 0);
        const legend = [...doc.querySelectorAll('[data-role="likert-legend-item"]')].map(e => e.getAttribute('data-level'));
        return { segs, legend };
    });
    // Through the interface: click the B label, tick or untick the box.
    async function toggle() {
        const lab = page.locator('#psroot [data-role="likert-item-label"]').nth(1);
        await lab.click({ force: true }); await page.waitForTimeout(500);
        const cb = page.locator('[data-field="tx-lk-reverse"], [data-field="lki-reverse"]').first();
        if (!(await cb.count())) return 'no reverse checkbox';
        await cb.click({ force: true });
        return '';
    }
    const r = {};
    let e = await toggle();
    if (!e) {
        await page.waitForTimeout(200); r.onFast = await read();
        await page.waitForTimeout(3000); r.onSlow = await read();
        e = await toggle();
        if (!e) {
            await page.waitForTimeout(200); r.offFast = await read();
            await page.waitForTimeout(3000); r.offSlow = await read();
        }
    }
    if (e) ok(false, '10: ' + e);
    else {
        const at = (x, lvl) => x.segs.length === 1 && x.segs[0].level === lvl && Math.abs(x.segs[0].pct - 100) < 1e-6;
        ok(at(r.onFast, '4') && r.onFast.legend.includes('4'), '10: an export right after reversing has 100% at 4 and 4 in the legend (' + JSON.stringify(r.onFast) + ')');
        ok(at(r.onSlow, '4') && r.onSlow.legend.includes('4'), '10: and after the round trip (' + JSON.stringify(r.onSlow) + ')');
        ok(at(r.offFast, '2') && !r.offFast.legend.includes('4'), '10: an export right after un-reversing has 100% at 2 and no 4 (' + JSON.stringify(r.offFast) + ')');
        ok(at(r.offSlow, '2') && !r.offSlow.legend.includes('4'), '10: and after the round trip (' + JSON.stringify(r.offSlow) + ')');
    }
    await ctx.close();
}

ok(pageErrors.length === 0, 'no page errors (' + pageErrors.slice(0, 2).join(' | ') + ')');
console.log((fail === 0 ? 'OUTSIDE REVIEW DEC 2026 CHECK PASS' : 'OUTSIDE REVIEW DEC 2026 CHECK FAIL') +
    ' (' + pass + ' ok, ' + fail + ' failing)');
await browser.close();
process.exit(fail === 0 ? 0 : 1);
