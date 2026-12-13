// Data integrity audit, Dec 2026 (DI-01 to DI-14): one check per finding,
// with the passing controls the audit named beside each.
//
//   DI-01 an excluded (or missing-coded) computed value stays out of the
//         formulas that read it and out of the chart.
//   DI-02 jamovi Text/ID columns stored in strings.bin import their text.
//   DI-03 integers past 2^53 stay distinct; a filter selects one person.
//   DI-04 a jamovi category labelled "NA" is data; coded rules still apply.
//   DI-05 Cut leaves the cell alone when the clipboard refuses the write.
//   DI-06 pasting a copied "Paris, France" fills one cell, not two.
//   DI-07 a slow menu Paste lands where it was asked for.
//   DI-08 a copied range ending in a blank pastes the blank.
//   DI-09 text duplicates are never "averaged"; numbers still are.
//   DI-10 reshape keeps ID type, missing labels and declared levels.
//   DI-11 reshape keeps exclusions and a filter on the ID.
//   DI-12 1904-system and pre-March-1900 Excel dates are right.
//   DI-13 Excel clock times, durations and fractional seconds are kept.
//   DI-14 uncalculated formulas and Excel errors are named in the preview.
//
// Fixtures (synthetic, from the audit kit) live in fixtures/data-integrity.
// Run from the repo root: node standalone/verify/data-integrity-dec2026-check.mjs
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
const FIX = path.join(HERE, 'fixtures', 'data-integrity');
const PAGE = 'file://' + (process.env.PS_PAGE ? path.resolve(process.env.PS_PAGE) : path.resolve(HERE, '..', 'index.html'));

let pass = 0, fail = 0;
function ok(cond, label) {
    if (cond) { pass++; console.log('  ok  ' + label); }
    else { fail++; console.log('  FAIL ' + label); }
}
const J = v => JSON.stringify(v);
const browser = await chromium.launch();
const pageErrors = [];
async function boot() {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const page = await ctx.newPage();
    page.on('pageerror', e => pageErrors.push(String(e)));
    await page.addInitScript(() => { try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} });
    await page.goto(PAGE); await page.waitForTimeout(900);
    if (await page.locator('#ps-welcome-new').isVisible().catch(() => false)) {
        await page.click('#ps-welcome-new'); await page.waitForTimeout(300);
    }
    return { ctx, page };
}
async function openFile(page, name) {
    await page.setInputFiles('#ps-file', path.join(FIX, name));
    await page.waitForTimeout(700);
    if (!name.endsWith('.omv')) {
        const use = page.locator('#ps-import-use');
        await use.waitFor({ state: 'visible', timeout: 5000 });
        const preview = await page.evaluate(() => {
            const b = document.getElementById('ps-import-use');
            const d = b && b.closest('[role=dialog]');
            return d ? d.innerText : '';
        });
        await use.click();
        await page.waitForTimeout(600);
        return preview;
    }
    await page.waitForTimeout(400);
    return '';
}
const table = page => page.evaluate(() => {
    const t = PS_SHELL.project.table;
    return { order: t.order, raw: t.raw, columns: t.columns, types: t.types, levels: t.levels,
             excluded: t.excluded, filters: t.filters || [], mask: t.filterMask,
             view: t.filteredView ? t.filteredView.raw : null };
});
const WORKFLOW = [['1', 'A', '1', '11'], ['2', 'B', '2', '14'], ['3', 'A', '3', '17'],
                  ['4', 'B', '4', '19'], ['5', 'A', '5', '22'], ['6', 'B', '6', '26']];
async function workflow(page) {
    await page.evaluate(rows => {
        PS_SHELL.loadTable('workflow', ['ID', 'Group', 'X', 'Y'], rows,
            { ID: 'continuous', Group: 'nominal', X: 'continuous', Y: 'continuous' });
        PS_SHELL.setWorkspace('data');
    }, WORKFLOW);
    await page.waitForTimeout(400);
}

// ---- DI-01: computed columns respect their own exclusions ----
{
    const { ctx, page } = await boot();
    await workflow(page);
    const r = await page.evaluate(async () => {
        const S = PS_SHELL, w = ms => new Promise(res => setTimeout(res, ms)), out = {};
        for (const [c, f] of [['Change', 'Y - X'], ['Scaled', 'Change * 2'], ['Avg', 'VMEAN(Change)'], ['Flag', 'ISMISSING(Change)']]) {
            const res = S.saveComputedColumn(c, f); if (res && res.error) return { error: res.error };
        }
        const snap = () => { const t = S.project.table; return { scaled: t.columns.Scaled[1], flag: t.columns.Flag[1], avg: t.columns.Avg[0], change: t.columns.Change[1] }; };
        S.setExcluded('Change', 1, true); await w(150); out.excl = snap();
        S.setModule('plotbuilder'); S.setRoles('plotbuilder', { xvar: 'Group', yvar: 'Scaled' }); S.setWorkspace('chart');
        await w(2200);
        out.bars = (gb2_undo.getData().bars || []).map(b => [b.x, (b.values || []).slice().sort((a, b) => a - b), b.mean]);
        const txt = S.projectText(); S.openProjectText(txt); await w(1200); out.reopen = snap();
        S.setWorkspace('data');
        S.setExcluded('Change', 1, false); await w(150); out.back = snap();
        S.setColumnMissingTokens('Change', '12'); await w(150); out.coded = snap();
        S.setColumnMissingTokens('Change', ''); S.setExcluded('X', 1, true); await w(150); out.source = snap();
        return out;
    });
    if (r.error) ok(false, 'DI-01: ' + r.error);
    else {
        ok(r.excl.change === null && r.excl.scaled === null, 'DI-01: excluding Change = 12 leaves Scaled missing, not 24 (' + J(r.excl) + ')');
        ok(Number(r.excl.flag) === 1, 'DI-01: ISMISSING(Change) is 1 on the excluded row (' + r.excl.flag + ')');
        ok(Math.abs(r.excl.avg - 15.2) < 1e-9, 'DI-01: VMEAN(Change) is 76 / 5 = 15.2 (' + r.excl.avg + ')');
        const B = r.bars.find(b => b[0] === 'B') || [];
        ok(J(B[1]) === J([30, 40]) && Math.abs(B[2] - 35) < 1e-9, 'DI-01: the chart\'s group B is 30, 40 with mean 35 (' + J(B) + ')');
        ok(r.reopen.scaled === null && Number(r.reopen.flag) === 1, 'DI-01: the same after save and reopen (' + J(r.reopen) + ')');
        ok(r.back.scaled === 24 && Number(r.back.flag) === 0, 'DI-01: lifting the exclusion restores 24 (' + J(r.back) + ')');
        ok(r.coded.scaled === null && Number(r.coded.flag) === 1, 'DI-01: 12 declared missing on Change behaves the same (' + J(r.coded) + ')');
        ok(r.source.scaled === null && Number(r.source.flag) === 1, 'DI-01 control: excluding the source X still works (' + J(r.source) + ')');
    }
    await ctx.close();
}

// ---- DI-02 / DI-04: jamovi files ----
{
    const { ctx, page } = await boot();
    await openFile(page, 'text-id.omv');
    let t = await table(page);
    ok(J(t.raw.Subject) === J(['A-001', 'β-02', '', 'S-03', 'A-001']), 'DI-02: jamovi text IDs import as text (' + J(t.raw.Subject) + ')');
    ok(J(t.raw.Group) === J(['Control', 'Dose', 'Control', 'Dose', 'Control']), 'DI-02: the labelled Group column next to it is unchanged');
    const reopened = await page.evaluate(async () => { const S = PS_SHELL; S.openProjectText(S.projectText()); await new Promise(r => setTimeout(r, 900)); return S.project.table.raw.Subject; });
    ok(J(reopened) === J(t.raw.Subject), 'DI-02: and they ride the saved project');
    await ctx.close();
}
{
    const { ctx, page } = await boot();
    await openFile(page, 'literal.omv');
    let t = await table(page);
    const present = t.columns.Zone.filter(v => v != null);
    ok(present.length === 4 && t.columns.Zone[0] === 'NA', 'DI-04: the jamovi category "NA" is data, four responses stay four (' + J(t.columns.Zone) + ')');
    await page.evaluate(async () => { const S = PS_SHELL; S.openProjectText(S.projectText()); await new Promise(r => setTimeout(r, 900)); });
    t = await table(page);
    ok(t.columns.Zone.filter(v => v != null).length === 4, 'DI-04: still four after save and reopen');
    await ctx.close();
}
{
    const { ctx, page } = await boot();
    await openFile(page, 'coded.omv');
    const t = await table(page);
    ok(J(t.columns.Group) === J(['A', 'B', null, 'A', null]) && J(t.columns.Count) === J([1, 2, null, 0, null]),
        'DI-04 control: the file\'s own missing rules (== 3, == 99) still apply (' + J([t.columns.Group, t.columns.Count]) + ')');
    await ctx.close();
}

// ---- DI-03: long identifiers ----
{
    const { ctx, page } = await boot();
    await openFile(page, 'keys.csv');
    let t = await table(page);
    ok(t.types.Subject !== 'continuous' && new Set(t.columns.Subject.map(String)).size === 3,
        'DI-03: three distinct long IDs stay three (' + t.types.Subject + ', ' + J(t.columns.Subject) + ')');
    ok(J(t.raw.Code) === J(['007', '009', '011']) && t.types.Code !== 'continuous', 'DI-03 control: 007 stays 007');
    await page.evaluate(() => PS_SHELL.setFilters([{ col: 'Subject', op: 'eq', value: '9007199254740993' }]));
    await page.waitForTimeout(500);
    t = await table(page);
    const kept = t.view ? t.view.Score : null;
    ok(J(kept) === J(['9']), 'DI-03: filtering for ...993 keeps only its score, 9 (' + J(kept) + ')');
    await ctx.close();
}

// ---- DI-05 to DI-08: clipboard ----
const FAKE_CLIP = mode => {
    window.fakeClip = {};
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
        writeText: async txt => { window.fakeClip.attempt = txt; if (mode === 'deny') throw Error('Test denial'); window.fakeClip.saved = txt; },
        readText: () => mode === 'delay' ? new Promise(r => { window.deliverPaste = r; }) : Promise.resolve(window.fakeClip.saved)
    } });
};
{
    const { ctx, page } = await boot();
    await workflow(page);
    const r = await page.evaluate(async FAKE => {
        const S = PS_SHELL, w = ms => new Promise(res => setTimeout(res, ms)), out = {};
        new Function('mode', '(' + FAKE + ')(mode)')('deny');
        S.setGridSelection('X', 1, 'X', 1);
        const undoBefore = S.dataHistory().undo;
        S.runCommand('cut-cells'); await w(300);
        out.denied = { x: S.project.table.raw.X[1], undoGrew: S.dataHistory().undo - undoBefore,
                       toast: (document.querySelector('#ps-toast') || {}).innerText || '' };
        new Function('mode', '(' + FAKE + ')(mode)')('allow');
        S.setGridSelection('X', 1, 'X', 1);
        S.runCommand('cut-cells'); await w(300);
        out.allowed = { x: S.project.table.raw.X[1], clip: window.fakeClip.saved };
        S.dataUndo(); await w(100);
        out.undone = S.project.table.raw.X[1];
        return out;
    }, FAKE_CLIP.toString());
    ok(r.denied.x === '2' && r.denied.undoGrew === 0, 'DI-05: a refused clipboard write leaves X = 2 and no undo step (' + J(r.denied) + ')');
    ok(r.allowed.x === '' && r.allowed.clip === '2' && r.undone === '2', 'DI-05 control: an allowed cut copies 2, clears it, and undo restores it (' + J(r.allowed) + ')');
    await ctx.close();
}
{
    const { ctx, page } = await boot();
    await workflow(page);
    const r = await page.evaluate(async FAKE => {
        const S = PS_SHELL, w = ms => new Promise(res => setTimeout(res, ms)), out = {};
        new Function('mode', '(' + FAKE + ')(mode)')('allow');
        S.setGridSelection('Group', 0, 'Group', 0); S.pasteMatrix([['Paris, France']]);
        S.setGridSelection('Group', 0, 'Group', 0);
        S.runCommand('copy-cells'); await w(250);
        S.setGridSelection('Group', 1, 'Group', 1);
        S.runCommand('paste-cells'); await w(300);
        const t = S.project.table;
        out.menu = { group: t.raw.Group[1], x: t.raw.X[1] };
        new Function('mode', '(' + FAKE + ')(mode)')('delay');
        S.setGridSelection('X', 1, 'X', 1);
        S.runCommand('paste-cells'); await w(50);
        S.setGridSelection('Y', 3, 'Y', 3);
        window.deliverPaste('77'); await w(300);
        out.delayed = { x: t.raw.X[1], y: S.project.table.raw.Y[3] };
        return out;
    }, FAKE_CLIP.toString());
    ok(r.menu.group === 'Paris, France' && r.menu.x === '2', 'DI-06: menu Copy/Paste of "Paris, France" fills one cell and X keeps 2 (' + J(r.menu) + ')');
    ok(r.delayed.x === '77' && r.delayed.y === '19', 'DI-07: a delayed Paste lands in X row 2, Y row 4 keeps 19 (' + J(r.delayed) + ')');
    await ctx.close();
}
{
    const { ctx, page } = await boot();
    const r = await page.evaluate(async () => {
        const S = PS_SHELL, w = ms => new Promise(res => setTimeout(res, ms)), out = [];
        const rows = [['Paris, France', 'x', 'guard1'], ['Portland, OR', 'y', 'guard2'], ['A;B', 'z', 'guard3'],
                      ['a\tb', 'v', 'guard4'], ['q\nr', 'w', 'guard5'], ['"a"', 's', 'guard6'], ['', 'clear', 'guard7']];
        S.loadTable('clip', ['From', 'Target', 'Guard'], rows); S.setWorkspace('data'); await w(300);
        for (const [a, b] of [[0, 0], [0, 1], [2, 2], [3, 3], [4, 4], [5, 5], [5, 6]]) {
            S.setGridSelection('From', a, 'From', b);
            const txt = S.selectionText();
            S.setGridSelection('Target', a, 'Target', a);
            const data = new DataTransfer(); data.setData('text/plain', txt);
            document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
            await w(150);
            const t = S.project.table;
            out.push({ a, b, target: t.raw.Target.slice(a, b + 1), from: t.raw.From.slice(a, b + 1), guard: t.raw.Guard.slice(a, b + 1) });
            S.dataUndo(); await w(100);
        }
        // External text is still read as delimited data.
        S.setGridSelection('Target', 0, 'Target', 0);
        const ext = new DataTransfer(); ext.setData('text/plain', 'p,q\nr,s');
        document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: ext, bubbles: true, cancelable: true }));
        await w(150);
        const t2 = S.project.table;
        return { runs: out, external: [t2.raw.Target[0], t2.raw.Guard[0], t2.raw.Target[1], t2.raw.Guard[1]] };
    });
    for (const run of r.runs) {
        const same = J(run.target) === J(run.from);
        const guards = run.guard.every((g, i) => g === 'guard' + (run.a + i + 1));
        ok(same && guards, (run.b === 6 ? 'DI-08' : 'DI-06') + ': From rows ' + (run.a + 1) + '-' + (run.b + 1) + ' paste into Target exactly, Guard untouched (' + J(run.target) + ' / ' + J(run.guard) + ')');
    }
    ok(J(r.external) === J(['p', 'q', 'r', 's']), 'DI-06 control: external comma text still splits into columns (' + J(r.external) + ')');
    await ctx.close();
}

// ---- DI-09 to DI-11: reshape to wide ----
async function reshape(page, k, setup) {
    await page.evaluate(([k, setup]) => {
        let rows = [['A', 'Pre', 1], ['A', 'Post', 2], ['B', 'Pre', 4], ['B', 'Post', 6]];
        const types = { Subject: 'id', Occ: 'nominal', Score: 'continuous' }, h = ['Subject', 'Occ', 'Score'];
        let levels = null;
        if (['text', 'num'].includes(k)) rows.splice(1, 0, ['A', 'Pre', 3]);
        if (k === 'text') { types.Score = 'nominal'; rows.forEach((v, j) => v[2] = ['poor', 'good', 'fair', 'poor', 'good'][j]); }
        if (k === 'id') rows.forEach(r => r[0] = r[0] === 'A' ? '9007199254740992' : '9007199254740993');
        if (k === 'miss') rows.forEach(r => r[0] = r[0] === 'A' ? 'NA' : 'EU');
        if (k === 'order') { h.push('Stage'); rows.forEach(r => r.push(r[0] === 'A' ? 'Late' : 'Early')); types.Stage = 'ordinal'; levels = { Stage: ['Early', 'Middle', 'Late'] }; }
        const S = PS_SHELL;
        S.loadTable('reshape-' + k, h, rows, types, levels); S.setWorkspace('data');
        if (k === 'miss') S.setMissingTokens('missing');
        if (k === 'filter') S.setFilters([{ col: 'Subject', op: 'eq', value: 'A' }]);
        if (k === 'exclude') S.setExcluded('Score', 1, true);
    }, [k, setup || null]);
    await page.waitForTimeout(400);
    await page.evaluate(() => PS_SHELL.runCommand('data-reshape'));
    await page.waitForTimeout(300);
    for (const [key, v] of [['id', 'Subject'], ['occ', 'Occ'], ['value', 'Score']]) await page.selectOption('#ps-reshape-' + key, v);
    await page.waitForTimeout(200);
    const remedies = [];
    for (const fix of ['aggregateMean', 'carryFirst']) {
        const b = page.locator('[data-reshape-remedy="' + fix + '"]:visible');
        if (await b.count()) { remedies.push(fix); await b.click(); await page.waitForTimeout(200); }
    }
    const problem = await page.locator('#ps-reshape-problem').innerText().catch(() => '');
    const preview = await page.locator('#ps-reshape-dialog').innerText();
    let after = null;
    if (await page.isEnabled('#ps-reshape-apply')) {
        await page.click('#ps-reshape-apply'); await page.waitForTimeout(500);
        after = await table(page);
    } else await page.keyboard.press('Escape');
    return { remedies, problem, preview, after };
}
{
    const { ctx, page } = await boot();
    const text = await reshape(page, 'text');
    ok(!text.remedies.includes('aggregateMean') && !text.after && /cannot be averaged/.test(text.problem) && !/averaged across/.test(text.preview),
        'DI-09: text duplicates are refused, not "averaged" (' + J({ remedies: text.remedies, problem: text.problem.slice(0, 160) }) + ')');
    const num = await reshape(page, 'num');
    ok(num.after && num.after.raw.Score_Pre[0] === '2' && /1 cell averaged/.test(num.preview), 'DI-09 control: 1 and 3 still average to 2 (' + J(num.after && num.after.raw.Score_Pre) + ')');
    const id = await reshape(page, 'id');
    ok(id.after && id.after.types.Subject === 'id' && J(id.after.raw.Subject) === J(['9007199254740992', '9007199254740993']) && id.after.raw.Score_Post[1] === '6',
        'DI-10: two long IDs stay two people, typed ID (' + J(id.after && [id.after.types.Subject, id.after.raw.Subject]) + ')');
    const miss = await reshape(page, 'miss');
    ok(miss.after && J(miss.after.columns.Subject) === J(['NA', 'EU']), 'DI-10: with "missing" as the only missing label, the ID NA survives (' + J(miss.after && miss.after.columns.Subject) + ')');
    const order = await reshape(page, 'order');
    ok(order.after && order.after.types.Stage === 'ordinal' && J(order.after.levels.Stage) === J(['Early', 'Middle', 'Late']),
        'DI-10: Stage stays ordinal with its unused Middle level (' + J(order.after && [order.after.types.Stage, order.after.levels.Stage]) + ')');
    const excl = await reshape(page, 'exclude');
    ok(excl.after && excl.after.raw.Score_Post[0] === '2' && excl.after.columns.Score_Post[0] === null &&
        !!(excl.after.excluded.Score_Post && excl.after.excluded.Score_Post[0]),
        'DI-11: A\'s excluded Post score of 2 is kept and still excluded (' + J(excl.after && [excl.after.raw.Score_Post, excl.after.excluded]) + ')');
    const filt = await reshape(page, 'filter');
    ok(filt.after && J(filt.after.filters) === J([{ col: 'Subject', op: 'eq', value: 'A' }]) && J(filt.after.view && filt.after.view.Subject) === J(['A']),
        'DI-11: the filter for A survives the reshape, B stays out (' + J(filt.after && [filt.after.filters, filt.after.view && filt.after.view.Subject]) + ')');
    await ctx.close();
}

// ---- DI-12 to DI-14: Excel ----
{
    const { ctx, page } = await boot();
    await openFile(page, 'calendar.xlsx');
    const cal = await table(page);
    await openFile(page, 'mac.xlsx');
    const mac = await table(page);
    ok(J(mac.raw.visit) === J(cal.raw.visit) && mac.raw.visit[0] === '2020-02-29' && mac.raw.visit[1] === '2024-01-15',
        'DI-12: the 1904-system workbook gives the same dates as the 1900 one (' + J(mac.raw.visit) + ' vs ' + J(cal.raw.visit) + ')');
    ok(J(mac.raw.followup) === J(cal.raw.followup), 'DI-12: and the same date-times (' + J(mac.raw.followup) + ')');
    await openFile(page, 'early.xlsx');
    const early = await table(page);
    ok(J(early.raw.event) === J(['1900-01-01', '1900-02-28', '1900-03-01']), 'DI-12: serials 1, 59 and 61 are 1900-01-01, 02-28 and 03-01 (' + J(early.raw.event) + ')');
    await openFile(page, 'time.xlsx');
    const tm = await table(page);
    ok(J(tm.raw.arrival) === J(['00:00:00', '12:34:56']), 'DI-13: clock times import as times of day, with no date (' + J(tm.raw.arrival) + ')');
    ok(J(tm.raw.duration) === J(['27:30:00', '03:05:00']), 'DI-13: a 27 h 30 min duration is 27:30:00 (' + J(tm.raw.duration) + ')');
    ok(tm.raw.recorded[0] !== tm.raw.recorded[1] && /14:30:00\.125$/.test(tm.raw.recorded[0]) && /14:30:00\.875$/.test(tm.raw.recorded[1]),
        'DI-13: timestamps .125 s and .875 s apart stay distinct (' + J(tm.raw.recorded) + ')');
    const prev = await openFile(page, 'uncached.xlsx');
    const un = await table(page);
    ok(/2 formulas have no saved result/.test(prev) && /D2/.test(prev) && /D3/.test(prev), 'DI-14: the preview names the two uncalculated formulas (' + J(prev.match(/[^·]*formula[^·]*/i)) + ')');
    ok(/Excel error/.test(prev) && /E2 #DIV\/0!/.test(prev), 'DI-14: and the #DIV/0! cell');
    ok(J(un.raw.gain) === J(['', '', '4']), 'DI-14: the cells stay blank rather than guessed (' + J(un.raw.gain) + ')');
    await openFile(page, 'calendar.xlsx');
    const calPrev = await page.evaluate(() => document.body.innerText);
    ok(!/no saved result|Excel error/.test(calPrev), 'DI-14 control: a clean workbook carries no such note');
    await ctx.close();
}

ok(pageErrors.length === 0, 'no page errors (' + pageErrors.slice(0, 2).join(' | ') + ')');
console.log((fail === 0 ? 'DATA INTEGRITY DEC 2026 CHECK PASS' : 'DATA INTEGRITY DEC 2026 CHECK FAIL') + ' (' + pass + ' ok, ' + fail + ' failing)');
await browser.close();
process.exit(fail === 0 ? 0 : 1);
