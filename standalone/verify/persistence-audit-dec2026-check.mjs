// Persistence audit, Dec 2026 (PP-01 to PP-10): one case per finding, with
// the passing controls the audit named beside each.
//
//   PP-01 a file saved before the sphericity rule (its id list lacks it)
//         reopens on Greenhouse-Geisser, the correction it was computed with
//         (Torry's ruling, Dec 13 2026), so the notice has no sphericity
//         change to name; a file saved here is untouched.
//   PP-02 Save straight after a Statistics or Format change writes the
//         changed setting: correlation method, a reversed survey item, the
//         scatter r/p method.
//   PP-03 Duplicate straight after a change keeps it on both charts.
//   PP-04 a deleted chart's id is never handed to the next new chart, so a
//         layout panel that placed it is not taken over; restoring brings
//         the original back into the panel.
//   PP-05 Undo/Redo of a delete act on that document only.
//   PP-06 Data Undo/Redo keeps a role change made after the data step, and
//         still hands back a role the step itself removed.
//   PP-07 reopening the file of a project with unsaved edits offers the
//         edits back and keeps them in Recent projects.
//   PP-08 a write that finishes after a later edit, or after another project
//         opened, does not report that later work as saved.
//   PP-09 a failed first write says so and offers a download; cancelling
//         the picker says so quietly.
//   PP-10 a second save inside the first's "Saved" animation still counts.
//
// Synthetic data is built inline. The native file picker is simulated
// in-page (PP-08, PP-09); PP-10 uses real downloads.
// Run from the repo root: node standalone/verify/persistence-audit-dec2026-check.mjs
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

// A fake showSaveFilePicker whose writes can be held, failed or cancelled.
function fakePicker() {
    window.__picks = 0; window.__written = []; window.__mode = 'ok'; window.__releases = [];
    window.showSaveFilePicker = async () => {
        window.__picks++;
        if (window.__mode === 'cancel') {
            const e = new Error('The user aborted a request.'); e.name = 'AbortError'; throw e;
        }
        return { name: 'disk.pand', createWritable: async () => {
            let buf = '';
            return { write: async t => { buf += t; },
                     close: () => new Promise((res, rej) => {
                         const mode = window.__mode;
                         if (mode === 'fail') {
                             const e = new Error('Quota exceeded'); e.name = 'QuotaExceededError';
                             rej(e); return;
                         }
                         const done = () => { window.__written.push(buf); res(); };
                         if (mode === 'hold') window.__releases.push(done); else done();
                     }) };
        } };
    };
}
async function boot({ native = false } = {}) {
    const ctx = await browser.newContext({ viewport: { width: 1490, height: 990 },
                                           acceptDownloads: true });
    const page = await ctx.newPage();
    page.on('pageerror', e => pageErrors.push(String(e)));
    await page.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
    if (native) await page.addInitScript(fakePicker);
    else await page.addInitScript(() => { window.showSaveFilePicker = undefined; });
    await page.goto(PAGE);
    await page.waitForFunction(() => !!window.PS_SHELL);
    await sleep(500);
    return page;
}
// Build a one-chart project in a scratch page and return its .pand text.
async function makeProject(spec) {
    const page = await boot();
    await page.evaluate(s => {
        const S = window.PS_SHELL;
        S.loadTable(s.name, s.header, s.rows, s.types || null);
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
    const r = await page.evaluate(t => window.PS_SHELL.openProjectText(t), text);
    if (!r || !r.ok) throw new Error('open failed ' + J(r));
    await sleep(1100);
}
async function download(page) {
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 5000 }),
                                    page.click('#ps-save')]);
    return fs.readFileSync(await dl.path(), 'utf8');
}
const modOpts = (text, mod) => {
    const o = JSON.parse(text).project.charts[0].options[mod] || {};
    const spec = o.chartSpec ? JSON.parse(o.chartSpec) : {};
    return { ...o, ...spec };
};
const queue = page => page.evaluate(() => Object.keys(window.__gb2_pendingOpts || {}));
const status = page => page.evaluate(() => ({
    chip: document.getElementById('ps-save-state').textContent,
    line: document.getElementById('ps-status-document').textContent,
    toasts: Array.from(document.querySelectorAll('.ps-toast-item')).map(e => e.innerText).join(' / ')
}));
const paste = async (page, v) => {
    await page.evaluate(v => {
        const S = window.PS_SHELL;
        S.setGridSelection('Value', 0, 'Value', 0); S.pasteMatrix([[String(v)]]);
    }, v);
    await sleep(300);
};

const T = {
    matrix: { name: 'matrix', header: ['X', 'Y', 'Z'],
              rows: [[1, 2, 9], [2, 5, 4], [3, 4, 8], [4, 7, 2], [5, 9, 6], [6, 15, 1]],
              module: 'corrplotbuilder', roles: { vars: ['X', 'Y', 'Z'] },
              options: { graphType: 'corrheatmap', corrMethod: 'pearson',
                         corrPAdjust: 'holm', corrValueContent: 'rp' } },
    survey: { name: 'survey', header: ['A', 'B'],
              rows: [[1, 2], [2, 3], [3, 4], [4, 1], [5, 2], [5, 1], [4, 1], [2, 5], [3, 2], [4, 1]],
              module: 'likertplotbuilder', roles: { items: ['A', 'B'] },
              options: { graphType: 'likertmeans', likertReverseItems: [] } },
    scatter: { name: 'scatter', header: ['X', 'Y'],
               rows: [[1, 2], [2, 5], [3, 4], [4, 7], [5, 9], [6, 15]],
               module: 'xyplotbuilder', roles: { xvar: 'X', yvar: 'Y' },
               options: { graphType: 'scatter', xyShowFit: true, xyStatsCorrType: 'spearman' } },
    regular: { name: 'regular', header: ['Cat', 'Value'],
               rows: [['A', 1], ['A', 2], ['A', 3], ['A', 4], ['B', 5], ['B', 6], ['B', 8], ['B', 9]],
               types: { Cat: 'nominal', Value: 'continuous' },
               module: 'plotbuilder', roles: { xvar: 'Cat', yvar: 'Value' },
               options: { graphType: 'bar' } },
    rm: { name: 'rm', header: ['A', 'B', 'C'],
          rows: [[16, 6, 8], [10, 12, 8], [14, 4, 12], [8, 10, 12], [15, 7, 9], [11, 11, 9]],
          module: 'rmplotbuilder', roles: { measures: ['A', 'B', 'C'] }, options: {} }
};
const P = {};
for (const k of Object.keys(T)) P[k] = await makeProject(T[k]);

// ---------------------------------------------------------------- PP-01
console.log('PP-01: the opening notice names a change the file never saw');
{
    const page = await boot();
    const file = JSON.parse(P.rm);
    ok(file.numericalChanges.includes('rm-sphericity-automatic'),
       'control: a file saved by this build lists the sphericity rule');
    await open(page, P.rm);
    let st = await status(page);
    ok(!/sphericity/.test(st.toasts), 'and opening it says nothing about it');
    const release = JSON.parse(P.rm);
    release.numericalChanges = release.numericalChanges.filter(id => id !== 'rm-sphericity-automatic');
    const page2 = await boot();
    await open(page2, JSON.stringify(release));
    st = await status(page2);
    // Torry's ruling (Dec 13 2026, MS-09): such a file keeps the
    // Greenhouse-Geisser correction it was computed with, so its numbers do
    // not move and the notice has nothing to say about sphericity.
    const kept = await page2.evaluate(() => {
        const c = window.PS_SHELL.chart();
        return (c.options.rmplotbuilder || {}).rmSphericity;
    });
    ok(kept === 'gg' && !/sphericity/.test(st.toasts),
       'a file saved before the rule (as the 3.3.0 release writes it) reopens on Greenhouse-Geisser, with no sphericity notice (' + kept + ')');
    const pure = await page2.evaluate(ids => window.PS_SHELL.numericalNoticeFor('3.3.0', '3.3.0', ids),
                                      release.numericalChanges);
    ok(/sphericity/.test(pure || ''), 'the pure gate agrees for this build');
    const older = await page2.evaluate(() => window.PS_SHELL.numericalNoticeFor('3.1.0', '3.1.1'));
    ok(older === null, 'control: a change not in a hypothetical older build still never fires');
    await page.context().close(); await page2.context().close();
}

// ---------------------------------------------------------------- PP-02
console.log('PP-02: Save straight after a change writes the change');
for (const c of [
    { key: 'matrix', mod: 'corrplotbuilder', field: 'corrMethod', to: 'spearman' },
    { key: 'scatter', mod: 'xyplotbuilder', field: 'xyStatsCorrType', to: 'pearson' },
    { key: 'survey', mod: 'likertplotbuilder', field: 'likertReverseItems', to: ['B'] }]) {
    const page = await boot();
    await open(page, P[c.key]);
    if (c.key === 'survey') {
        await page.locator('#psroot svg text').filter({ hasText: /^B$/ }).first().click();
        await page.locator('input[data-field=tx-lk-reverse]').first().check();
    } else {
        await page.locator('button[title=Statistics]').first().click(); await sleep(300);
        await page.locator('select[aria-label="Correlation method"]:visible').first().selectOption(c.to);
    }
    await sleep(120);
    const q = await queue(page);
    const text = await download(page);
    ok(q.length > 0, c.key + ': the change was still queued when Save ran (' + q.join(',') + ')');
    ok(J(modOpts(text, c.mod)[c.field]) === J(c.to),
       c.key + ': the file holds ' + c.field + ' = ' + J(modOpts(text, c.mod)[c.field]));
    const again = await boot();
    await open(again, text);
    await sleep(600);
    const eng = await again.evaluate(f => window.gb2_undo.getData()[f], c.field);
    ok(J(eng) === J(c.to), c.key + ': reopened in a fresh session it draws ' + J(eng));
    await page.context().close(); await again.context().close();
}

// ---------------------------------------------------------------- PP-03
console.log('PP-03: Duplicate straight after a change keeps it on both');
{
    const page = await boot();
    await open(page, P.survey);
    await page.locator('#psroot svg text').filter({ hasText: /^B$/ }).first().click();
    await page.locator('input[data-field=tx-lk-reverse]').first().check();
    await sleep(120);
    const q = await queue(page);
    await page.evaluate(() => window.PS_SHELL.runCommand('duplicate-document'));
    await sleep(2200);
    const docs = await page.evaluate(() => window.PS_SHELL.charts().map(c => {
        const o = c.options[c.module] || {};
        const s = o.chartSpec ? JSON.parse(o.chartSpec) : {};
        return { id: c.id, rev: s.likertReverseItems || o.likertReverseItems || [] };
    }));
    ok(q.length > 0, 'the reversal was still queued when Duplicate ran');
    ok(docs.length === 2 && docs.every(d => J(d.rev) === '["B"]'),
       'source and copy both keep B reversed ' + J(docs));
    const eng = await page.evaluate(() => window.gb2_undo.getData().likertReverseItems);
    ok(J(eng) === '["B"]', 'the copy on screen draws B reversed');
    await page.context().close();
}

// ---------------------------------------------------------------- PP-04
console.log('PP-04: a deleted chart\'s id stays reserved');
{
    const page = await boot();
    await open(page, P.regular);
    const sh = async (fn, t = 750) => { await page.evaluate(fn); await sleep(t); };
    await sh(() => window.PS_SHELL.addLayout());
    await sh(() => window.PS_SHELL.addChart('distplotbuilder'), 350);
    await sh(() => window.PS_SHELL.setRoles('distplotbuilder', { var: 'Value' }), 1200);
    await sh(() => window.PS_SHELL.switchChart('c2'));
    await sh(() => {
        document.getElementById('ps-laddchart').click();
        document.querySelector('#ps-lchartmenu button[data-chart="c3"]').click();
    }, 1700);
    const docs = () => page.evaluate(() => window.PS_SHELL.charts().map(c => ({
        id: c.id, module: c.module || null,
        panels: c.type === 'layout' ? c.items.filter(i => i.kind === 'chart').map(i => i.chartId) : null })));
    let d = await docs();
    ok(d.some(x => J(x.panels) === '["c3"]') && d.some(x => x.id === 'c3' && x.module === 'distplotbuilder'),
       'setup: the layout panel shows c3, a histogram');
    await sh(() => window.PS_SHELL.closeDocument('c3'));
    await sh(() => window.PS_SHELL.switchChart('c1'));
    await sh(() => window.PS_SHELL.runCommand('duplicate-document'), 1000);
    d = await docs();
    const copy = d.find(x => x.module === 'plotbuilder' && x.id !== 'c1');
    ok(copy && copy.id !== 'c3', 'the duplicate takes a fresh id (' + (copy && copy.id) + '), not the deleted c3');
    ok(!d.some(x => x.id === 'c3'), 'nothing live claims the orphaned panel\'s c3');
    const saved = await page.evaluate(() => window.PS_SHELL.projectText());
    await sh(() => window.PS_SHELL.runCommand('reopen-closed'), 1000);
    d = await docs();
    ok(d.some(x => x.id === 'c3' && x.module === 'distplotbuilder'),
       'restoring brings the histogram back as c3, into its panel');
    const page2 = await boot();
    await open(page2, saved);
    await page2.evaluate(() => window.PS_SHELL.addChart('plotbuilder'));
    await sleep(600);
    const ids = await page2.evaluate(() => window.PS_SHELL.charts().map(c => c.id));
    ok(!ids.filter(i => i === 'c3').length,
       'reopened with the orphaned panel, a new chart still avoids c3 (' + ids.join(',') + ')');
    await page.context().close(); await page2.context().close();
}

// ---------------------------------------------------------------- PP-05
console.log('PP-05: Undo/Redo of a delete touch that document only');
{
    const page = await boot();
    await open(page, P.regular);
    const sh = async (fn, t = 750) => { await page.evaluate(fn); await sleep(t); };
    const docs = () => page.evaluate(() => window.PS_SHELL.charts().map(c => c.id + ':' + c.module + ':' + c.name));
    await sh(() => window.PS_SHELL.addChart('distplotbuilder'), 350);
    await sh(() => window.PS_SHELL.setRoles('distplotbuilder', { var: 'Value' }), 1200);
    await sh(() => window.PS_SHELL.closeDocument('c2'));
    await sh(() => window.PS_SHELL.switchChart('c1'));
    await sh(() => window.PS_SHELL.runCommand('duplicate-document'), 1000);
    const afterDup = await docs();
    await sh(() => window.PS_SHELL.runCommand('undo'), 1000);
    const afterUndo = await docs();
    await sh(() => window.PS_SHELL.runCommand('redo'), 1000);
    const afterRedo = await docs();
    const copy = afterDup.find(s => /copy$/.test(s));
    ok(copy && !/^c2:/.test(copy), 'the copy does not reuse c2 (' + copy + ')');
    ok(afterUndo.some(s => /^c2:distplotbuilder/.test(s)) && afterUndo.includes(copy),
       'Undo restores the deleted chart beside the copy ' + J(afterUndo));
    ok(!afterRedo.some(s => /^c2:/.test(s)) && afterRedo.includes(copy),
       'Redo deletes the restored chart again and the copy survives ' + J(afterRedo));
}

// ---------------------------------------------------------------- PP-06
console.log('PP-06: Data Undo keeps later role changes');
{
    const page = await boot();
    await open(page, P.matrix);
    const sh = async (fn, t = 900) => { await page.evaluate(fn); await sleep(t); };
    const vars = () => page.evaluate(() => window.PS_SHELL.chart().roles.corrplotbuilder.vars);
    await sh(() => window.PS_SHELL.setExcluded('X', 0, true));
    await sh(() => window.PS_SHELL.setRoles('corrplotbuilder', { vars: ['Y', 'Z'] }), 1200);
    ok(J(await vars()) === '["Y","Z"]', 'setup: X excluded in one cell, then removed from the matrix');
    await sh(() => window.PS_SHELL.dataUndo(), 1200);
    const ex = await page.evaluate(() => Object.keys((window.PS_SHELL.project.table.excluded || {}).X || {}).length);
    ok(ex === 0, 'Undo takes the exclusion back');
    ok(J(await vars()) === '["Y","Z"]', 'and leaves the matrix on Y and Z ' + J(await vars()));
    const cell = await page.evaluate(() => (window.gb2_undo.getData().corrCells || []).length);
    ok(cell > 0 && cell <= 4, 'the drawn matrix is still the 2-variable one (' + cell + ' cells)');
    await sh(() => window.PS_SHELL.dataRedo(), 1200);
    ok(J(await vars()) === '["Y","Z"]', 'Redo also keeps Y and Z');
    // Control: a step that itself removes an assigned column hands it back.
    const page2 = await boot();
    await open(page2, P.matrix);
    await page2.evaluate(() => window.PS_SHELL.deleteVariable('X')); await sleep(1000);
    const gone = await page2.evaluate(() => window.PS_SHELL.chart().roles.corrplotbuilder.vars);
    await page2.evaluate(() => window.PS_SHELL.dataUndo()); await sleep(1200);
    const back = await page2.evaluate(() => window.PS_SHELL.chart().roles.corrplotbuilder.vars);
    ok(!gone.includes('X') && J(back) === '["X","Y","Z"]',
       'control: deleting X drops it from the matrix and Undo puts it back ' + J(gone) + ' -> ' + J(back));
    await page.context().close(); await page2.context().close();
}

// ---------------------------------------------------------------- PP-07
console.log('PP-07: reopening the same file keeps unsaved edits reachable');
{
    const page = await boot();
    await open(page, P.regular);
    await paste(page, 31);
    ok(/Modified/.test((await status(page)).chip), 'setup: the edit reads as modified');
    await open(page, P.regular);
    const st = await status(page);
    const rec = await page.evaluate(() => window.PS_SHELL.recentProjects().map(r => ({
        name: r.name, v: r.snapshot && r.snapshot.table.raw.Value[0] })));
    ok(/had changes not saved to/.test(st.toasts), 'opening it again offers the edited version back');
    ok(rec.some(r => /unsaved changes/.test(r.name) && String(r.v) === '31') &&
       rec.some(r => String(r.v) === '1'),
       'Recent projects keeps the edited version beside the reopened one ' + J(rec));
    const undo = page.locator('.ps-toast-item button', { hasText: 'Undo' }).first();
    if (await undo.count()) await undo.click();
    await sleep(900);
    const v = await page.evaluate(() => window.PS_SHELL.project.table.raw.Value[0]);
    ok(String(v) === '31', 'Undo on the offer brings the 31 back');
    // Control: a project with no unsaved edits reopens without an offer.
    const page2 = await boot();
    await open(page2, P.regular);
    await open(page2, P.regular);
    ok(!/not saved/.test((await status(page2)).toasts), 'control: reopening an unedited file makes no offer');
    await page.context().close(); await page2.context().close();
}

// ---------------------------------------------------------------- PP-08
console.log('PP-08: a late write acknowledges only what it wrote');
{
    const page = await boot({ native: true });
    await open(page, P.regular);
    await paste(page, 31);
    await page.evaluate(() => { window.__mode = 'hold'; });
    await page.click('#ps-save'); await sleep(200);
    await paste(page, 46);
    await page.evaluate(() => window.__releases.forEach(f => f()));
    await sleep(1600);
    const st = await status(page);
    const written = await page.evaluate(() => window.__written.map(t => JSON.parse(t).project.table.raw.Value[0]));
    ok(J(written) === '["31"]', 'the held write carried 31');
    ok(/Modified/.test(st.chip) && /Unsaved/.test(st.line),
       'with 46 on screen the status stays modified (' + st.chip + ' / ' + st.line + ')');
    await page.evaluate(() => { window.__mode = 'ok'; });
    await page.click('#ps-save'); await sleep(1600);
    ok(/^Saved$/.test((await status(page)).chip), 'control: a save with nothing after it reads Saved');
    await page.context().close();

    const p2 = await boot({ native: true });
    await open(p2, P.regular);
    await paste(p2, 31);
    await p2.evaluate(() => { window.__mode = 'hold'; });
    await p2.click('#ps-save'); await sleep(200);
    await open(p2, P.matrix);
    await p2.evaluate(() => window.PS_SHELL.setExcluded('X', 1, true)); await sleep(300);
    await p2.evaluate(() => window.__releases.forEach(f => f()));
    await sleep(1600);
    const st2 = await status(p2);
    ok(/Modified/.test(st2.chip), 'another project opened meanwhile is not marked saved (' + st2.chip + ')');
    await p2.evaluate(() => { window.__mode = 'ok'; });
    await p2.click('#ps-save'); await sleep(800);
    ok(await p2.evaluate(() => window.__picks) === 2,
       'and its next Save asks where to save instead of overwriting the first project\'s file');
    await p2.context().close();
}

// ---------------------------------------------------------------- PP-09
console.log('PP-09: failure and cancellation are told apart');
for (const mode of ['fail', 'cancel']) {
    const page = await boot({ native: true });
    await open(page, P.regular);
    await paste(page, 31);
    await page.evaluate(m => { window.__mode = m; }, mode);
    await page.click('#ps-save'); await sleep(900);
    const st = await status(page);
    if (mode === 'fail') {
        ok(/Could not save disk\.pand \(Quota exceeded\)/.test(st.toasts) && /Download a copy/.test(st.toasts),
           'a failed first write names the failure and offers a download');
        const btn = page.locator('.ps-toast-item button', { hasText: 'Download a copy' }).first();
        let got = null;
        if (await btn.count()) {
            const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 5000 }), btn.click()]);
            got = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
        }
        ok(!!got && String(got.project.table.raw.Value[0]) === '31', 'and the download carries the edit');
    } else {
        ok(/Save cancelled/.test(st.toasts) && !/Could not save/.test(st.toasts),
           'cancelling the picker says so, without an error');
    }
    ok(/Modified/.test(st.chip), mode + ': the status stays modified');
    await page.context().close();
}

// ---------------------------------------------------------------- PP-10
console.log('PP-10: a second quick save still counts');
{
    const page = await boot();
    await open(page, P.regular);
    await paste(page, 31);
    const one = await download(page);
    await paste(page, 46);
    const two = await download(page);
    await sleep(1700);
    const st = await status(page);
    ok(String(JSON.parse(one).project.table.raw.Value[0]) === '31' &&
       String(JSON.parse(two).project.table.raw.Value[0]) === '46', 'the two files hold 31 and 46');
    ok(st.chip === 'Saved' && !/Unsaved/.test(st.line),
       'after the animation the status reads saved (' + st.chip + ' / ' + st.line + ')');
    await page.context().close();
}

ok(pageErrors.length === 0, 'no page errors ' + J(pageErrors.slice(0, 3)));
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
