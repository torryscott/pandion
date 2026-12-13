// Dec 2026 method audit, MS-06 and MS-07: Help me choose read column types
// and names only, so the design behind them was guessed.
//
//   MS-06  An ID column was "ignored". Six people measured Before and After
//          were compared as twelve independent people (Welch p = .083; the
//          paired p is .005), and four people with ten readings each became
//          forty cases (Welch t(38), p < .001; on the four person means,
//          t(2), p = .400).
//   MS-07  A grouping variable tipped three unrelated measurements (height,
//          weight, age) into Repeated Measures, and Time1..Time3 lost the
//          repeated-measures reading when declared ordinal.
//
// Torry's decision (Dec 13 2026, "Ask about repeated IDs"): when a selected
// ID repeats, the wizard asks what one row represents and offers the paired
// reshape; it suggests repeated measures only for occasion-like columns.
// This check drives the real wizard on the audit's cases (the same data,
// loaded as tables) and follows each answer through to the statistic.
import { createRequire } from 'node:module';
import path from 'node:path';

function loadPlaywright() {
    for (const base of [process.cwd(), new URL('.', import.meta.url).pathname,
                        '/private/tmp', '/tmp']) {
        try { return createRequire(path.join(base, 'x.js'))('playwright'); }
        catch { /* try the next shared dependency location */ }
    }
    console.error('playwright not found');
    process.exit(2);
}
let failures = 0;
function ok(cond, msg) {
    if (cond) console.log('  ok  ' + msg);
    else { failures++; console.log('  FAIL ' + msg); }
}
const { chromium } = loadPlaywright();
const PAGE = 'file://' + (process.env.PS_PAGE
    ? path.resolve(process.env.PS_PAGE)
    : path.resolve(new URL('.', import.meta.url).pathname, '..', 'index.html'));
const browser = await chromium.launch();
const errors = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));

const seq = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const CASES = {
    long: {
        header: ['Participant', 'Time', 'Value'],
        types: { Participant: 'id', Time: 'nominal', Value: 'continuous' },
        rows: seq(1, 6).flatMap((p, i) => [
            [String(p), 'Before', String([1, 2, 3, 4, 5, 6][i])],
            [String(p), 'After', String([3, 4, 6, 6, 8, 12][i])]])
    },
    unique: {
        header: ['Participant', 'Time', 'Value'],
        types: { Participant: 'id', Time: 'nominal', Value: 'continuous' },
        rows: seq(1, 12).map(p => [String(p), p % 2 ? 'Before' : 'After',
            ['1', '3', '2', '4', '3', '6', '4', '6', '5', '8', '6', '12'][p - 1]])
    },
    cluster: {
        header: ['Participant', 'Arm', 'Value'],
        types: { Participant: 'id', Arm: 'nominal', Value: 'continuous' },
        rows: [[1, 'East', 1], [2, 'East', 5], [3, 'West', 4], [4, 'West', 8]]
            .flatMap(([p, arm, base]) => seq(0, 9).map(k =>
                [String(p), arm, String(Math.round((base + k / 100) * 100) / 100)]))
    },
    extra: {
        header: ['Week1', 'Week2', 'Age_years'],
        types: { Week1: 'continuous', Week2: 'continuous', Age_years: 'continuous' },
        rows: [[11, 13, 48], [12, 14, 45], [13, 16, 49], [14, 16, 43], [15, 18, 47],
               [16, 22, 44]].map(r => r.map(String))
    },
    unrelated: {
        header: ['Arm', 'Height_cm', 'Weight_kg', 'Age_years'],
        types: { Arm: 'nominal', Height_cm: 'continuous', Weight_kg: 'continuous',
                 Age_years: 'continuous' },
        rows: [['East', 162, 58, 26], ['East', 164, 59, 23], ['East', 166, 61, 27],
               ['West', 168, 61, 21], ['West', 170, 63, 25], ['West', 172, 67, 22]]
            .map(r => r.map(String))
    },
    time: {
        header: ['Week1', 'Week2'],
        types: { Week1: 'continuous', Week2: 'continuous' },
        rows: [[11, 13], [12, 14], [13, 16], [14, 16], [15, 18], [16, 22]]
            .map(r => r.map(String))
    },
    ratings: {
        header: ['Time1', 'Time2', 'Time3'],
        types: { Time1: 'ordinal', Time2: 'ordinal', Time3: 'ordinal' },
        rows: [[1, 6, 2], [2, 5, 3], [3, 4, 4], [4, 3, 5], [5, 2, 6], [6, 1, 1]]
            .map(r => r.map(String))
    },
    survey: {
        header: ['Item1', 'Item2', 'Item3'],
        types: { Item1: 'continuous', Item2: 'continuous', Item3: 'continuous' },
        rows: [[1, 6, 2], [2, 5, 3], [3, 4, 4], [4, 3, 5], [5, 2, 6], [6, 1, 1]]
            .map(r => r.map(String))
    }
};
CASES.ratingNum = Object.assign({}, CASES.ratings, {
    types: { Time1: 'continuous', Time2: 'continuous', Time3: 'continuous' } });

async function fresh(key) {
    const page = await (await browser.newContext({ viewport: { width: 1440, height: 980 } })).newPage();
    page.on('pageerror', e => errors.push(key + ': ' + String(e)));
    await page.addInitScript(() => {
        try { localStorage.setItem('psstandalone.coach.clickToEdit.v1', '1'); } catch (e) {}
    });
    await page.goto(PAGE);
    await page.waitForFunction(() => !!window.PS_SHELL);
    await sleep(500);
    await page.click('#ps-welcome-sample');
    await sleep(700);
    const c = CASES[key];
    await page.evaluate(c => window.PS_SHELL.loadTable('choose-' + c.name, c.header,
        c.rows, c.types), Object.assign({ name: key }, c));
    await sleep(500);
    await page.evaluate(() => window.PS_SHELL.showHelpMeChoose());
    await sleep(250);
    for (const n of c.header) await page.click(`[data-hmc-variable="${n}"]`);
    await sleep(150);
    return page;
}
const csv = page => page.evaluate(() =>
    window.PS_SHELL.tableToCsv(window.PS_SHELL.project.table));
const panelText = page => page.evaluate(() =>
    document.querySelector('.ps-hmc-recommend-panel').textContent.replace(/\s+/g, ' '));
const cards = page => page.$$eval('.ps-hmc-data-result .ps-hmc-result-head h3',
    els => els.map(e => e.textContent.trim()));
const chartState = page => page.evaluate(() => ({
    module: window.PS_SHELL.chart().module, roles: window.PS_SHELL.rolesStore() }));
async function comparisons(page) {
    await page.click('button[title=Statistics]');
    await sleep(800);
    return page.$$eval('[data-cmp-apa]', els =>
        els.map(e => e.textContent.replace(/\s+/g, ' ').trim()));
}
async function answer(page, value) {
    await page.click(`[data-hmc-answer="${value}"]`);
    await sleep(200);
}

console.log('MS-06: six people measured Before and After (long table)');
let page = await fresh('long');
ok(/What does one row represent\?/.test(await panelText(page)) &&
   /Participant repeats: 12 rows hold 6 different Participant values/.test(await panelText(page)),
   'the repeated ID raises the question, with the counts');
ok((await cards(page)).length === 0,
   'no recommendation is offered until the question is answered');
await answer(page, 'occasion');
ok(JSON.stringify(await cards(page)) === '["Repeated Measures"]',
   'one Participant at one Time recommends Repeated Measures');
ok(await page.locator('[data-hmc-reshape="Participant"]').count() === 1,
   'and offers the reshape to one row per Participant');
await page.click('[data-hmc-reshape="Participant"]');
await sleep(400);
const picked = await page.evaluate(() => ['ps-reshape-id', 'ps-reshape-occ',
    'ps-reshape-value'].map(id => document.getElementById(id).value));
ok(JSON.stringify(picked) === '["Participant","Time","Value"]',
   'the reshape dialog opens with Participant, Time and Value picked');
await page.click('#ps-reshape-apply');
await sleep(1500);
let st = await chartState(page);
ok(st.module === 'rmplotbuilder' &&
   JSON.stringify(st.roles.measures) === '["Value_Before","Value_After"]',
   'applying starts Repeated Measures on the new occasion columns (' +
   JSON.stringify(st.roles.measures) + ')');
let rowsCmp = await comparisons(page);
ok(rowsCmp.length === 1 && /paired t/.test(rowsCmp[0]) && /t\(5\) = -4\.74/.test(rowsCmp[0]) &&
   /\.005/.test(rowsCmp[0]),
   'Compare pairs gives the paired t, t(5) = -4.74, p = .005 (' + rowsCmp[0] + ')');
await page.evaluate(() => window.PS_SHELL.dataUndo());
await sleep(500);
const undone = (await csv(page)).split('\n')[0];
ok(/Participant,Time,Value/.test(undone), 'one data undo restores the long table');
await page.context().close();

page = await fresh('long');
await answer(page, 'independent');
let names = await cards(page);
ok(names[0] === 'Compare Groups',
   'a different case in each row keeps the independent comparison (' + names.join(', ') + ')');
await page.click('[data-hmc-data-create="plotbuilder"]');
await sleep(1500);
rowsCmp = await comparisons(page);
ok(/Welch t/.test(rowsCmp[0] || '') && /\.083/.test(rowsCmp[0] || ''),
   'and Compare pairs runs Welch, p = .083, as the user confirmed');
await page.context().close();

page = await fresh('unique');
ok(!/What does one row represent/.test(await panelText(page)) &&
   (await cards(page))[0] === 'Compare Groups',
   'twelve different people: no question, Compare Groups as before');
await page.context().close();

console.log('MS-06: four people with ten readings each');
page = await fresh('cluster');
ok(/Participant repeats: 40 rows hold 4 different Participant values, and each Participant stays in one Arm group/
   .test(await panelText(page)), 'the nested ID raises the question');
await answer(page, 'repeat');
ok(await page.locator('[data-hmc-unit-means="Participant"]').count() === 1 &&
   /4 cases, not 40/.test(await panelText(page)),
   'several readings per Participant offers one row per Participant');
await page.click('[data-hmc-unit-means="Participant"]');
await sleep(800);
const averaged = await csv(page);
ok(averaged.trim().split('\n').length === 5 && /1\.045/.test(averaged) &&
   /West,8\.045/.test(averaged),
   'averaging leaves four rows with each Participant\'s mean and Arm kept');
names = await cards(page);
ok(names[0] === 'Compare Groups' &&
   !/What does one row represent/.test(await panelText(page)),
   'the guide then recommends Compare Groups for the averaged table');
await page.click('[data-hmc-data-create="plotbuilder"]');
await sleep(1500);
rowsCmp = await comparisons(page);
ok(/t\(2\) = -1\.06/.test(rowsCmp[0] || '') && /\.400/.test(rowsCmp[0] || ''),
   'Welch on the four Participant means: t(2) = -1.06, p = .400 (' + rowsCmp[0] + ')');
await page.evaluate(() => window.PS_SHELL.dataUndo());
await sleep(500);
ok((await csv(page)).trim().split('\n').length === 41,
   'one data undo restores all forty readings');
await page.context().close();

console.log('MS-07: occasion columns only');
page = await fresh('extra');
st = null;
ok((await cards(page))[0] === 'Repeated Measures' &&
   /Week1 and Week2 have sequential names/.test(await panelText(page)) &&
   /same quantity, on the same scale/.test(await panelText(page)) &&
   /Age_years would remain unassigned/.test(await panelText(page)),
   'Week1, Week2 and Age: RM names its occasions, asks for the same quantity, leaves Age out');
await page.click('[data-hmc-data-create="rmplotbuilder"]');
await sleep(1200);
st = await chartState(page);
ok(JSON.stringify(st.roles.measures) === '["Week1","Week2"]', 'and prefills only Week1 and Week2');
await page.context().close();

page = await fresh('unrelated');
names = await cards(page);
ok(names[0] === 'Correlation Matrix' && names[1] === 'Repeated Measures',
   'Arm plus height, weight and age: correlation first, RM only as the alternative (' +
   names.join(', ') + ')');
await page.context().close();

page = await fresh('time');
ok(!/data-hmc-answer/.test(await page.content()) &&
   (await cards(page))[0] === 'Repeated Measures',
   'positive control Week1, Week2: Repeated Measures, no question');
await page.click('[data-hmc-data-create="rmplotbuilder"]');
await sleep(1500);
rowsCmp = await comparisons(page);
ok(/paired t/.test(rowsCmp[0] || '') && /\.005/.test(rowsCmp[0] || ''),
   'and its paired t is p = .005');
await page.context().close();

for (const key of ['ratings', 'ratingNum']) {
    const label = key === 'ratings' ? 'ordinal' : 'numeric';
    page = await fresh(key);
    ok(/Are Time1, Time2 and Time3 one question asked at different times\?/
       .test(await panelText(page)) && (await cards(page)).length === 0,
       `Time1..Time3 declared ${label}: the guide asks about timing first`);
    await answer(page, 'time');
    names = await cards(page);
    ok(names[0] === 'Repeated Measures' && names[1] === 'Likert / Survey',
       `${label}, same rating over time: Repeated Measures, Likert as the alternative`);
    await page.click('[data-hmc-data-create="rmplotbuilder"]');
    await sleep(1200);
    st = await chartState(page);
    ok(st.module === 'rmplotbuilder' &&
       JSON.stringify(st.roles.measures) === '["Time1","Time2","Time3"]' &&
       !st.roles.betweenVar,
       `${label}: the RM chart takes the three occasions and no between-groups variable`);
    await page.context().close();
    page = await fresh(key);
    await answer(page, 'items');
    names = await cards(page);
    ok(names[0] === 'Likert / Survey' && names.indexOf('Repeated Measures') === -1,
       `${label}, different questions: Likert, with no repeated-measures alternative`);
    await page.context().close();
}

page = await fresh('survey');
ok(!/data-hmc-answer/.test(await page.content()) &&
   (await cards(page))[0] === 'Likert / Survey',
   'Item1..Item3: no timing question, Likert as before');
await page.context().close();

console.log('a plain Reshape is not the wizard\'s');
page = await fresh('long');
await answer(page, 'occasion');
await page.click('[data-hmc-reshape="Participant"]');
await sleep(300);
await page.click('#ps-reshape-close');
await sleep(200);
const before = await page.evaluate(() => window.PS_SHELL.charts().length);
await page.evaluate(() => window.PS_SHELL.runCommand('data-reshape'));
await sleep(300);
await page.click('#ps-reshape-apply');
await sleep(1200);
ok(await page.evaluate(() => window.PS_SHELL.charts().length) === before,
   'reshaping from the Data menu after a cancelled wizard reshape starts no chart');
await page.context().close();

ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
await browser.close();
if (failures) {
    console.log(`WIZARD DESIGN CHECK FAIL (${failures})`);
    process.exit(1);
}
console.log('WIZARD DESIGN CHECK PASS');
