// The usage counters on the site (Sep 2026, worker/README.md).
//
// The home page footer carries one settled line ("Browser app used N
// times since <date>", from GET /api/counts) and usage.html (its own page
// since Sep 25 2026, so Torry can open it directly; no nav entry) carries
// the counts as a dashboard since Nov 2026: one period switch for four
// tiles and an "Also counted" line, and one card that shows a count over
// time, by place or as numbers, with "Which downloads / pages / films"
// closed under it. The dashboard reads GET /api/daily and /api/places (our
// Worker) and GitHub's Releases API (every installer and .jmo, summed
// across releases), and degrades honestly when a source fails. The
// portable download buttons send a click ping. The pages are served under
// a routed https://pandionplots.com so the page's own fetches resolve (a
// file:// page cannot fetch at all).
//
// Cases:
//   1. The usage page with every source answering, on a fixed clock: it
//      opens on All time, with the Browser app tile counting every start;
//      All time takes GitHub's own totals for the downloads, old
//      plotstudio-*.jmo names folded into the jamovi 2.7 files, feeds and
//      archives left out; the Downloads tile splits into the desktop app,
//      the jamovi module and the portable file; 30 days sums the hourly
//      record; the Also counted line shows the days the app was opened,
//      card scans, the Bluesky link and Learn films; Which downloads lists
//      every file under its kind; the status line stays hidden; Countries
//      shows a dash without /api/places.
//   2. Every source failing: the tiles and the Also counted line keep their
//      dashes, the status line shows, the chart says so, no page error.
//   3. Home: the footer line shows the launch count and date; hidden when
//      the API fails; the portable buttons (home and Download page) send
//      POST /api/hit/portable with no body on click.
//   4. A count over time in the card (Oct 2026 chart, Nov 2026 card), on a
//      fixed clock with /api/daily routed to a fixture: the page opens on
//      every start of the browser app, all time, by day from the first
//      counted day; the days the app was opened count browser-days; a count
//      opens in the card titled as it is named; Numbers lists every day newest first,
//      zeros included; the period and Day/Week/Month rebin it (sums checked
//      against an independent count here), a grouping that would leave one
//      point is disabled and a chosen grouping survives the period switch;
//      the pointer and the arrow keys read each point; the Downloads chart
//      starts at the first hourly check; a file opened from Which downloads
//      folds the old jamovi name in, and the link back returns with the
//      Which line open; the cards and the Bluesky link count from their own
//      first day; the address remembers the count, the view, the period
//      and the open Which line, and a page opened at such an address shows
//      it; a count with no history, /api/daily failing and a phone at 320px
//      each behave; axe finds nothing with the card and the Which line open.
//   5. The site pings (Nov 2026): a person's browser (webdriver false)
//      reading the gallery sends page:gallery on load and one time band
//      when the page is hidden, both empty POSTs and neither twice; the
//      home page is page:home; a Learn film's play button turning to
//      Pause then Replay sends tour:<id>:start and :done once each; a
//      headless browser sends nothing; and on the usage page Which pages
//      puts the most read page first with times read and the minute-or-more
//      sum, a page never read shows zeros, a page opens its chart from that
//      kind's own first day with the reading noun, and Which films (still
//      open) puts the most started film first with played to the end.
//   6. Where visitors come from (Nov 2026), in the card's By place view,
//      with /api/places routed to a fixture made by the Worker's own
//      placeSummary: the world map shades exactly the listed countries and
//      the US map exactly the listed states, everything else stays "fewer
//      than 5, or none"; the legend, the summary line and both tables (with
//      the "other" and "not known" rows, and a listed country too small for
//      the outlines) match; the Countries tile counts every country; the
//      tiles and the Also counted line switch the maps, the Browser app
//      tile showing the days the app was opened and saying so; the pointer and the
//      arrow keys read a place; a count whose United States total is under
//      5 withholds the states; no single place under 5 is ever written;
//      /api/places failing still draws the outlines and says so; nothing
//      overflows at 320px.
// CONTROL (the site before the dashboard): cases 1, 2, 4, 5 (the usage
// part) and 6 find no tiles, each records a FAIL and the run goes on.
// PS_SITE_DIR=<another website dir> runs the cases against that tree (the
// control for the pings in case 5 is the site before the pings: no ping).
//
// Usage: node website/verify-counts.mjs
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { placeSummary } from '../worker/index.js';
function loadPlaywright() {
    for (const base of [process.env.GB2_NODE_BASE, process.cwd(), '/private/tmp', '/tmp'].filter(Boolean)) {
        try { return createRequire(path.join(base, 'x.js'))('playwright'); } catch { /* next */ }
    }
    console.error('playwright not found'); process.exit(2);
}
const { chromium } = loadPlaywright();
const websiteDir = process.env.PS_SITE_DIR ? path.resolve(process.env.PS_SITE_DIR) : path.dirname(fileURLToPath(import.meta.url));
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : ' FAIL ') + m); if (!c) fails++; };

const COUNTS = { updated: '2026-09-25T10:00:00Z',
    launch: { count: 1234, since: '2026-09-25' }, 'launch-day': { count: 321, since: '2026-09-25' }, portable: { count: 45, since: '2026-09-26' },
    card: { count: 12, since: '2026-10-12' }, bsky: { count: 7, since: '2026-10-16' } };
const asset = (name, n, at) => ({ name, download_count: n, created_at: at });
const RELEASES = [
    { tag_name: 'v3.1.3', assets: [asset('Pandion-Plots-macOS.dmg', 16, '2026-09-14T10:00:00Z'), asset('Pandion-Plots-Windows-x64.exe', 26, '2026-09-14T10:00:00Z'),
        asset('pandion-macos-arm64.jmo', 35, '2026-09-14T10:00:00Z'), asset('pandion-win-x64.jmo', 32, '2026-09-14T10:00:00Z'),
        asset('pandion-macos-arm64-jamovi28.jmo', 18, '2026-09-14T10:00:00Z'), asset('pandion-win-x64-jamovi28.jmo', 17, '2026-09-14T10:00:00Z'),
        asset('pandion-macos-x64.jmo', 4, '2026-09-23T10:00:00Z'),
        asset('latest.yml', 31, '2026-09-14T10:00:00Z'), asset('Pandion-Plots-macOS.zip', 3, '2026-09-14T10:00:00Z')] },
    { tag_name: 'v3.1.0', assets: [asset('Pandion-Plots-macOS.dmg', 13, '2026-08-23T10:00:00Z'), asset('Pandion-Plots-Windows-x64.exe', 10, '2026-08-23T10:00:00Z'),
        asset('pandion-macos-arm64.jmo', 6, '2026-08-23T10:00:00Z'), asset('pandion-win-x64.jmo', 10, '2026-08-23T10:00:00Z')] },
    { tag_name: 'v2.9.5', assets: [asset('plotstudio-macos-arm64.jmo', 8, '2026-07-25T10:00:00Z'), asset('plotstudio-win-x64.jmo', 6, '2026-07-25T10:00:00Z')] },
];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };

async function open(browser, file, { counts, releases, daily, now, width, human, places } = {}) {
    const ctx = await browser.newContext({ viewport: { width: width || 1280, height: 900 } });
    // A person's browser: the site pings (and the app's launch ping) stay
    // silent under automation, so a case that expects them says so.
    if (human) await ctx.addInitScript(() => {
        try { Object.defineProperty(navigator, 'webdriver', { get: () => false }); } catch (e) {}
    });
    const pings = [];
    await ctx.route('https://pandionplots.com/**', route => {
        const u = new URL(route.request().url());
        if (u.pathname.startsWith('/api/hit/')) {
            pings.push({ kind: u.pathname.slice('/api/hit/'.length), method: route.request().method(), body: route.request().postData() });
            return route.fulfill({ status: 204 });
        }
        if (u.pathname === '/api/daily') {
            return daily ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(daily) })
                         : route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"down"}' });
        }
        if (u.pathname === '/api/places') {
            return places ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(places) })
                          : route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"down"}' });
        }
        if (u.pathname === '/api/counts') {
            return counts ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(counts) })
                          : route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"down"}' });
        }
        // A directory serves its index.html, as the host does for /docs/.
        let f = path.join(websiteDir, u.pathname === '/' ? 'index.html' : u.pathname);
        if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
        if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return route.fulfill({ status: 404, body: 'not found' });
        return route.fulfill({ status: 200, contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
    });
    await ctx.route('https://api.github.com/**', route => releases
        ? route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(releases) })
        : route.fulfill({ status: 403, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{}' }));
    // Nothing else leaves the page (fonts, other hosts): stay offline.
    await ctx.route(/^https?:\/\/(?!pandionplots\.com|api\.github\.com)/, route => route.abort());
    const page = await ctx.newPage();
    const errors = []; page.on('pageerror', e => errors.push(String(e)));
    if (now) await page.clock.setFixedTime(new Date(now));
    await page.goto('https://pandionplots.com/' + file);
    await page.waitForTimeout(1200);
    return { ctx, page, pings, errors };
}
// Case 1 and case 4: a fixed clock and a day-by-day history.
const NOW = '2026-10-20T15:00:00Z';
const DAY = 86400000, day0 = Date.UTC(2026, 8, 25), today = Date.UTC(2026, 9, 20);
const iso = t => new Date(t).toISOString().slice(0, 10);
// Starts: a fixed pattern with every fifth day missing (a zero, not a gap).
const launch = {}, launchDay = {};
for (let t = day0, i = 0; t <= today; t += DAY, i++) {
    if (i % 5 !== 3) launch[iso(t)] = (i * 7) % 11 + 1;
    launchDay[iso(t)] = (i % 4) + 1;
}
const DAILY = {
    updated: NOW, hitsSince: '2026-09-25',
    hits: { launch: Object.entries(launch), 'launch-day': Object.entries(launchDay), card: [['2026-10-12', 2], ['2026-10-19', 3]],
        bsky: [['2026-10-16', 1], ['2026-10-20', 2]] },
    // Only the cards and the Bluesky link have their own first day here:
    // every other count falls back to hitsSince, as with a Worker from
    // before hitsSinceOf.
    hitsSinceOf: { card: '2026-10-12', bsky: '2026-10-16' },
    downloadsSince: '2026-10-01', downloadsChecked: '2026-10-20T14:59:00.000Z',
    downloads: {
        'Pandion-Plots-macOS.dmg': [['2026-10-02', 2], ['2026-10-09', 1], ['2026-10-20', 3]],
        'plotstudio-win-x64.jmo': [['2026-10-03', 1]],
        'pandion-win-x64.jmo': [['2026-10-03', 2], ['2026-10-10', 4]],
    },
};
// The expected numbers, counted here independently of the page.
const sumDays = (series, from, to) => { let n = 0; for (let t = from; t <= to; t += DAY) n += series[iso(t)] || 0; return n; };
const fmt = n => n.toLocaleString('en-US');

// The dashboard as it stands: the tiles, the Also counted line, the status
// line and the Which line.
const dash = page => page.evaluate(() => {
    const txt = el => el ? el.textContent.replace(/\s+/g, ' ').trim() : null;
    const tiles = {}, also = {};
    for (const t of document.querySelectorAll('.tile')) tiles[t.getAttribute('data-measure')] = { n: txt(t.querySelector('[data-role="tile-n"]')), sub: txt(t.querySelector('.tile-sub')), pressed: t.getAttribute('aria-pressed') === 'true' };
    for (const b of document.querySelectorAll('.also-item')) also[b.getAttribute('data-measure')] = txt(b.querySelector('[data-role="also-n"]'));
    const st = document.querySelector('[data-role="usage-status"]'), w = document.querySelector('[data-role="ex-which"]');
    const lead = document.querySelector('[data-role="ex-which-lead"]');
    return { tiles, also, period: txt(document.querySelector('[data-role="dash-period"]')), status: st && !st.hidden ? txt(st) : null,
        which: !w || w.hidden ? null : { open: w.open, summary: txt(w.querySelector('summary')), lead: lead && !lead.hidden ? txt(lead) : null,
            head: [...w.querySelectorAll('thead th')].map(th => txt(th)),
            rows: [...w.querySelectorAll('tbody tr')].map(tr => [...tr.children].map(td => txt(td))),
            buttons: w.querySelectorAll('tbody .nb-row-btn').length, note: txt(document.querySelector('[data-role="ex-which-note"]')) } };
});
// The card: its title, view, period, grouping, chart and numbers.
const card = page => page.evaluate(() => {
    const txt = el => el ? el.textContent.replace(/\s+/g, ' ').trim() : null;
    const pressed = sel => [...document.querySelectorAll(sel)].filter(b => b.getAttribute('aria-pressed') === 'true').map(b => txt(b)).join();
    const back = document.querySelector('[data-role="ex-back"]'), plot = document.querySelector('[data-role="ex-plot"]');
    return { title: txt(document.querySelector('[data-role="ex-title"]')), back: back.hidden ? null : txt(back),
        tab: pressed('[data-tab]'), range: pressed('[data-range]'), bin: pressed('[data-bin]'),
        disabled: [...document.querySelectorAll('[data-bin]')].filter(b => b.disabled).map(b => txt(b)).join(),
        total: txt(document.querySelector('[data-role="ex-total"]')), note: txt(document.querySelector('[data-role="ex-note"]')),
        points: plot.querySelectorAll('[data-role="uc-point"]').length, line: !!plot.querySelector('[data-role="uc-line"]'),
        empty: txt(plot.querySelector('.uc-empty')),
        numbers: [...document.querySelectorAll('[data-role="ex-tbody"] tr')].map(tr => [...tr.children].map(td => txt(td))),
        hash: location.hash };
});
const pick = (page, key) => page.click(`.tile[data-measure="${key}"], .also-item[data-measure="${key}"]`, { timeout: 3000 });
// A case that throws (on a control tree there is no dashboard to read)
// records one FAIL and the run goes on to the next case.
const runCase = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ' stopped: ' + String(e && e.message || e).split('\n')[0]); } };
const openWhich = async page => {
    if (await page.evaluate(() => { const w = document.querySelector('[data-role="ex-which"]'); return !w.hidden && !w.open; }))
        await page.click('[data-role="ex-which"] summary');
};
const whichRow = (page, name) => page.evaluate(n => {
    const b = [...document.querySelectorAll('[data-role="ex-which-tbody"] .nb-row-btn')].find(x => x.textContent.trim() === n);
    if (b) b.click();
    return !!b;
}, name);
const clickPortable = page => page.evaluate(() => {
    const l = document.querySelector('a[data-count="portable"]');
    if (!l) return false;
    l.addEventListener('click', e => e.preventDefault(), { once: true });
    l.click();
    return true;
});

const browser = await chromium.launch();
try {
    // Case 1: the usage page, every source answering but /api/places.
    await runCase('Case 1', async () => {
        const { ctx, page, errors } = await open(browser, 'usage.html', { releases: RELEASES, daily: DAILY, now: NOW });
        let d = await dash(page);
        const sAll = sumDays(launch, day0, today), dAll = sumDays(launchDay, day0, today);
        ok(d.tiles.browser && d.period === 'All time' && d.tiles.browser.pressed, 'Usage page: four tiles under the period switch, All time and Browser app chosen (' + JSON.stringify([d.period, Object.keys(d.tiles)]) + ')');
        ok(d.tiles.browser.n === fmt(sAll) && d.tiles.browser.sub === 'every start, reloads included', 'Usage page: the Browser app tile counts every start since counting began (' + JSON.stringify(d.tiles.browser) + ')');
        ok(d.tiles.downloads.n === '201' && d.tiles.downloads.sub === 'Desktop app 65 · jamovi module 136 · portable file 0',
           'Usage page: All time takes GitHub\'s own totals, summed across releases, old names folded in, feeds and archives left out (' + JSON.stringify(d.tiles.downloads) + ')');
        ok(d.tiles.pages.n === '0', 'Usage page: Page readings with no page read is a zero (' + d.tiles.pages.n + ')');
        ok(d.tiles.countries.n === '-', 'Usage page: Countries keeps its dash while /api/places does not answer (' + d.tiles.countries.n + ')');
        ok(d.also.days === fmt(dAll) && d.also.card === '5' && d.also.bsky === '3' && d.also.films === '0',
           'Usage page: the Also counted line shows the days the app was opened, card scans, Bluesky link visits and Learn films (' + JSON.stringify(d.also) + ')');
        ok(d.status === null, 'Usage page: the status line stays hidden when the sources answer');
        await page.click('[data-range="30"]');
        d = await dash(page);
        ok(d.period === 'The last 30 days' && d.tiles.downloads.n === '13' && d.tiles.downloads.sub === 'Desktop app 6 · jamovi module 7 · portable file 0',
           'Usage page: 30 days sums the hourly record and splits it by kind, the old jamovi name folded in (' + JSON.stringify(d.tiles.downloads) + ')');
        ok(d.tiles.browser.n === fmt(sAll) && d.also.days === fmt(dAll), 'Usage page: every day of this history falls in the last 30 days, so those counts stay');
        await page.click('[data-range="all"]');
        await pick(page, 'downloads');
        d = await dash(page);
        ok(d.which && d.which.open === false && d.which.summary === 'Which downloads all 9 files, by kind', 'Usage page: Downloads has a closed Which line naming its files (' + JSON.stringify(d.which && d.which.summary) + ')');
        await openWhich(page);
        d = await dash(page);
        const got = d.which.rows.map(r => r[0] + ' = ' + r[2]);
        const want = ['Desktop app = 65', 'macOS (.dmg) = 29', 'Windows (.exe) = 36', 'jamovi module = 136',
            'macOS (Apple silicon), jamovi 28 = 18', 'macOS (Apple silicon), jamovi 2.7 = 49', 'macOS (Intel), jamovi 28 = 0',
            'macOS (Intel), jamovi 2.7 = 4', 'Windows, jamovi 28 = 17', 'Windows, jamovi 2.7 = 48',
            'Portable HTML file = 0', 'download clicks on this site = 0'];
        ok(JSON.stringify(got) === JSON.stringify(want), 'Usage page: Which downloads lists every file under its kind, with the subtotals (' + JSON.stringify(got) + ')');
        ok(d.which.head[2] === 'All time' && d.which.buttons === 9 && /GitHub.s own totals/.test(d.which.note),
           'Usage page: its column follows the period, each file opens its chart, and the note says where the totals come from (' + JSON.stringify([d.which.head, d.which.buttons, d.which.note]) + ')');
        ok(errors.length === 0, 'Usage page: no page errors' + (errors.length ? ': ' + errors[0] : ''));
        await ctx.close();
    });
    // Case 2: the usage page, every source failing.
    await runCase('Case 2', async () => {
        const { ctx, page, errors } = await open(browser, 'usage.html', {});
        const d = await dash(page), c = await card(page);
        const dashes = d.tiles.browser && ['browser', 'downloads', 'pages', 'countries'].every(k => d.tiles[k].n === '-') && Object.values(d.also).every(n => n === '-');
        ok(dashes, 'Usage page: with every source down the tiles and the Also counted line keep their dashes (' + JSON.stringify([d.tiles, d.also]) + ')');
        ok(typeof d.status === 'string' && /could not be loaded/i.test(d.status), 'Usage page: and the status line says so (' + d.status + ')');
        ok(c.empty === 'The history could not be loaded right now.', 'Usage page: and so does the chart (' + c.empty + ')');
        ok(errors.length === 0, 'Usage page: no page errors when the sources fail' + (errors.length ? ': ' + errors[0] : ''));
        await ctx.close();
    });
    // Case 3: the home page footer and the portable click ping.
    {
        const a = await open(browser, 'index.html', { counts: COUNTS });
        const foot = await a.page.evaluate(() => { const s = document.querySelector('[data-role="foot-count"]'); return s ? { hidden: s.hidden, text: s.textContent.replace(/\s+/g, ' ').trim() } : null; });
        ok(!!foot && foot.hidden === false && /1,234/.test(foot.text) && /25 Sep 2026/.test(foot.text), 'home: the footer line shows the launch count and date (' + JSON.stringify(foot) + ')');
        ok(await clickPortable(a.page), 'home: the portable button carries data-count');
        await a.page.waitForTimeout(400);
        ok(a.pings.length === 1 && a.pings[0].kind === 'portable' && a.pings[0].method === 'POST' && !a.pings[0].body, 'home: the portable button sends one empty POST /api/hit/portable (' + JSON.stringify(a.pings) + ')');
        ok(a.errors.length === 0, 'home: no page errors' + (a.errors.length ? ': ' + a.errors[0] : ''));
        await a.ctx.close();
        const b = await open(browser, 'index.html', {});
        const foot2 = await b.page.evaluate(() => { const s = document.querySelector('[data-role="foot-count"]'); return s ? s.hidden : null; });
        ok(foot2 === true, 'home: the footer line stays hidden when the counter API fails');
        ok(b.errors.length === 0, 'home: no page errors when the API fails');
        await b.ctx.close();
        const c = await open(browser, 'download.html', { counts: COUNTS });
        ok(await clickPortable(c.page), 'download page: the portable button carries data-count');
        await c.page.waitForTimeout(400);
        ok(c.pings.length === 1 && c.pings[0].kind === 'portable', 'download page: the portable button sends the click ping too');
        await c.ctx.close();
    }
    // Case 4: a count over time in the card.
    await runCase('Case 4', async () => {
        const { ctx, page, errors } = await open(browser, 'usage.html', { releases: RELEASES, daily: DAILY, now: NOW });
        let c = await card(page);
        const s30 = sumDays(launch, day0, today);
        ok(c.title === 'Browser app, every start (reloads included)' && c.tab === 'Over time' && c.range === 'All time' && c.bin === 'Day' && c.points === 26 && c.line,
           'History: the page opens on every start of the browser app, all time by day, from the first counted day: 26 points (' + JSON.stringify([c.title, c.tab, c.range, c.bin, c.points]) + ')');
        ok(c.total === fmt(s30) + ' starts since 25 Sep 2026', 'History: the total says what it counts and since when (' + c.total + ')');
        await pick(page, 'days'); c = await card(page);
        ok(c.title === 'Browser app, days it was opened (one per browser per day)' && c.total === fmt(sumDays(launchDay, day0, today)) + ' browser-days since 25 Sep 2026',
           'History: the days the app was opened count browser-days (' + c.title + ' / ' + c.total + ')');
        await pick(page, 'browser'); await page.click('[data-range="30"]'); c = await card(page);
        ok(c.range === '30 days' && c.total === fmt(s30) + ' starts in the last 30 days (counting began 25 Sep 2026)',
           'History: 30 days says what the window holds and when counting began (' + c.total + ')');
        await page.click('[data-tab="numbers"]'); c = await card(page);
        ok(c.tab === 'Numbers' && c.numbers.length === 26 && c.numbers[0][0] === 'Tue 20 Oct 2026, so far' && c.numbers[0][1] === String(launch['2026-10-20']) && c.numbers[25][0] === 'Fri 25 Sep 2026',
           'History: Numbers lists every day, newest first, today marked so far (' + JSON.stringify(c.numbers[0]) + ')');
        const zeroDay = c.numbers.find(r => r[0] === 'Mon 28 Sep 2026');
        ok(zeroDay && zeroDay[1] === '0', 'History: a day with no row is a zero, not a gap (' + JSON.stringify(zeroDay) + ')');

        await page.click('[data-tab="time"]');
        await page.click('[data-range="7"]'); c = await card(page);
        ok(c.points === 7 && c.total === fmt(sumDays(launch, today - 6 * DAY, today)) + ' starts in the last 7 days', 'History: 7 days shows the last seven days (' + c.points + ', ' + c.total + ')');
        ok(c.disabled === 'Month', 'History: a grouping that would leave one point is disabled (Month on a week)');
        await page.click('[data-bin="week"]'); await page.click('[data-tab="numbers"]'); c = await card(page);
        ok(c.bin === 'Week' && c.numbers.length === 2 && c.numbers[0][0] === '19 Oct to 20 Oct 2026, so far' && c.numbers[0][1] === String(sumDays(launch, Date.UTC(2026, 9, 19), today))
           && c.numbers[1][0] === '14 Oct to 18 Oct 2026', 'History: weeks start on Monday and the window trims the first one (' + JSON.stringify(c.numbers) + ')');
        await page.click('[data-tab="time"]');
        await page.click('[data-range="all"]'); c = await card(page);
        ok(c.range === 'All time' && c.bin === 'Week' && c.points === 5, 'History: All time keeps the chosen grouping: five weeks since 25 Sep (' + JSON.stringify([c.range, c.bin, c.points]) + ')');
        await page.click('[data-tab="numbers"]'); c = await card(page);
        ok(c.numbers[4] && c.numbers[4][0] === '25 Sep to 27 Sep 2026' && c.numbers[4][1] === String(sumDays(launch, day0, Date.UTC(2026, 8, 27))), 'History: the first week starts on the first counted day (' + JSON.stringify(c.numbers[4]) + ')');
        await page.click('[data-tab="time"]'); await page.click('[data-bin="month"]'); c = await card(page);
        ok(c.total === fmt(s30) + ' starts since 25 Sep 2026', 'History: All time totals everything since counting began (' + c.total + ')');
        await page.click('[data-tab="numbers"]'); c = await card(page);
        ok(c.numbers.length === 2 && c.numbers[0][0] === 'October 2026, so far' && c.numbers[0][1] === fmt(sumDays(launch, Date.UTC(2026, 9, 1), today))
           && c.numbers[1][0] === '25 Sep to 30 Sep 2026', 'History: months, the partial first one shown as its span (' + JSON.stringify(c.numbers) + ')');

        // The pointer reads a point.
        await page.click('[data-tab="time"]'); await page.click('[data-range="30"]'); await page.click('[data-bin="day"]');
        // Bring the chart into view first, instantly: the page scrolls smoothly,
        // and a point still below the window would be aimed at off-screen.
        await page.evaluate(() => document.querySelector('[data-role="ex-plot"]').scrollIntoView({ block: 'center', behavior: 'instant' }));
        await page.waitForTimeout(50);
        const pt = await page.evaluate(() => { const r = document.querySelectorAll('[data-role="ex-plot"] [data-role="uc-point"]')[10].getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
        await page.mouse.move(pt.x, pt.y);
        const tip = await page.evaluate(() => { const t = document.querySelector('[data-role="ex-plot"] [data-role="uc-tip"]'); return t && !t.hidden ? t.textContent : null; });
        const d10 = iso(day0 + 10 * DAY), n10 = launch[d10] || 0;
        ok(tip === n10 + ' ' + (n10 === 1 ? 'start' : 'starts') + 'Mon 5 Oct 2026', 'History: hovering a point shows its count and day (' + tip + ')');
        await page.mouse.move(5, 5);
        // The keyboard reads the points too.
        await page.focus('[data-role="ex-plot"]');
        let kb = await page.evaluate(() => [document.querySelector('[data-role="ex-plot"] [data-role="uc-tip"]').textContent, document.querySelector('[data-role="ex-live"]').textContent]);
        ok(kb[0].startsWith(String(launch['2026-10-20'])) && /20 Oct 2026, so far/.test(kb[1]), 'History: focusing the chart reads the newest point aloud (' + kb[1] + ')');
        await page.keyboard.press('ArrowLeft');
        kb = await page.evaluate(() => document.querySelector('[data-role="ex-live"]').textContent);
        ok(kb === (launch['2026-10-19'] || 0) + ' starts, Mon 19 Oct 2026', 'History: the left arrow steps back a day (' + kb + ')');
        await page.keyboard.press('Home');
        kb = await page.evaluate(() => document.querySelector('[data-role="ex-live"]').textContent);
        ok(/Fri 25 Sep 2026$/.test(kb), 'History: Home goes to the first point (' + kb + ')');

        // Downloads: the chart starts at the first hourly check; a file opens from Which downloads.
        await pick(page, 'downloads'); c = await card(page);
        ok(c.title === 'Downloads: the desktop app, the jamovi module and the portable file' && c.points === 20 && c.total === '13 downloads in the last 30 days (download history began 1 Oct 2026)',
           'History: the Downloads chart starts at the first hourly check (' + c.points + ', ' + c.total + ')');
        await openWhich(page);
        ok(await whichRow(page, 'Windows, jamovi 2.7'), 'History: Which downloads names the jamovi 2.7 Windows file');
        c = await card(page);
        ok(c.title === 'jamovi module, Windows, jamovi 2.7' && c.back === '‹ All downloads' && c.points === 20 && c.total === '7 downloads in the last 30 days (download history began 1 Oct 2026)',
           'History: a file opens over time, the old jamovi name folded in, with a link back (' + JSON.stringify([c.title, c.back, c.points, c.total]) + ')');
        ok(/every hour/.test(c.note) && /starts on 1 Oct 2026/.test(c.note), 'History: the note says how the download history is kept (' + c.note + ')');
        await page.click('[data-tab="numbers"]'); c = await card(page);
        ok((c.numbers.find(r => r[0] === 'Sat 3 Oct 2026') || [])[1] === '3', 'History: 1 under the old name and 2 under the new on 3 Oct make 3');
        await page.click('[data-role="ex-back"]');
        const back = await page.evaluate(() => ({ title: document.querySelector('[data-role="ex-title"]').textContent, open: document.querySelector('[data-role="ex-which"]').open,
            focus: document.activeElement && document.activeElement.tagName }));
        ok(back.title.startsWith('Downloads:') && back.open && back.focus === 'SUMMARY', 'History: the link back returns to Downloads with Which downloads open and focus on it (' + JSON.stringify(back) + ')');
        // A count with no clicks yet: zeros, honestly; and a plain click anywhere on a row opens it.
        await page.click('[data-role="ex-which-tbody"] tr:last-child td:last-child'); c = await card(page);
        ok(c.title === 'Portable HTML file, download clicks' && c.points === 26 && c.total === '0 download clicks in the last 30 days (counting began 25 Sep 2026)',
           'History: clicking anywhere on a row opens it, and a count with no clicks yet shows zeros since counting began (' + c.title + ' / ' + c.total + ')');

        // The printed cards and the Bluesky link: from their own first day.
        await pick(page, 'card'); c = await card(page);
        ok(c.points === 9 && c.total === '5 scans in the last 30 days (counting began 12 Oct 2026)' && c.title === 'Printed cards, QR code scans' && c.back === null,
           'History: the cards count scans from their own first day (' + c.points + ', ' + c.total + ')');
        await pick(page, 'bsky'); c = await card(page);
        ok(c.points === 5 && c.total === '3 visits in the last 30 days (counting began 16 Oct 2026)' && c.title === 'Bluesky link, visits',
           'History: the Bluesky link counts visits from its own first day (' + c.points + ', ' + c.total + ')');
        await page.click('[data-tab="numbers"]'); c = await card(page);
        ok(JSON.stringify(c.numbers[0]) === '["Tue 20 Oct 2026, so far","2"]' && JSON.stringify(c.numbers[4]) === '["Fri 16 Oct 2026","1"]',
           'History: its numbers run from today back to its first day (' + JSON.stringify([c.numbers[0], c.numbers[4]]) + ')');
        ok(c.hash === '#m=bsky&t=numbers&r=30&w=1', 'History: the address remembers the count, the view, the period and the open Which line (' + c.hash + ')');

        // Accessibility with the card and the Which line open.
        await pick(page, 'pages'); await page.click('[data-tab="time"]');
        let axeSrc = null;
        for (const base of [process.env.GB2_NODE_BASE, process.cwd(), '/private/tmp', '/tmp'].filter(Boolean)) {
            try { axeSrc = fs.readFileSync(createRequire(path.join(base, 'x.js')).resolve('axe-core/axe.min.js'), 'utf8'); break; } catch { /* next */ }
        }
        if (axeSrc) {
            await page.addScriptTag({ content: axeSrc });
            const v = await page.evaluate(async () => (await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } }))
                .violations.map(x => x.id + ' x' + x.nodes.length + ': ' + x.nodes[0].target.join(' ')));
            ok(v.length === 0, 'History: axe finds no WCAG 2.2 AA violation with the card and the Which line open' + (v.length ? ' (' + v.join('; ') + ')' : ''));
        } else console.log('  --  History: axe check skipped (axe-core not installed)');
        ok(errors.length === 0, 'History: no page errors' + (errors.length ? ': ' + errors[0] : ''));
        await ctx.close();

        // An address with a count, a view, a period and the Which line.
        const at = await open(browser, 'usage.html#m=films&t=numbers&r=7&w=1', { releases: RELEASES, daily: DAILY, now: NOW });
        const atC = await card(at.page), atD = await dash(at.page);
        ok(atC.title === 'Learn films, times started' && atC.tab === 'Numbers' && atC.range === '7 days' && atD.which && atD.which.open && /^Which films/.test(atD.which.summary),
           'History: a page opened at such an address shows that count, view, period and Which line (' + JSON.stringify([atC.title, atC.tab, atC.range, atD.which && atD.which.summary]) + ')');
        await at.ctx.close();

        // Before the first hourly check, and with /api/daily down.
        const early = Object.assign({}, DAILY, { downloadsSince: null, downloads: {} });
        const e1 = await open(browser, 'usage.html#m=a%3APandion-Plots-macOS.dmg&t=time&r=30', { releases: RELEASES, daily: early, now: NOW });
        const e1c = await card(e1.page);
        ok(e1c.title === 'Desktop app for macOS (.dmg)' && e1c.empty === 'No history yet.' && /fills in after the first check/.test(e1c.note),
           'History: before the first hourly check a file says it has no history yet (' + JSON.stringify([e1c.title, e1c.empty, e1c.note]) + ')');
        await e1.ctx.close();
        const e2 = await open(browser, 'usage.html', { releases: RELEASES, daily: null, now: NOW });
        const e2c = await card(e2.page);
        ok(e2c.empty === 'The history could not be loaded right now.' && e2.errors.length === 0, 'History: with /api/daily down the chart says so, with no page error (' + e2c.empty + ')');
        await e2.ctx.close();

        // A phone: the page and the chart fit the column.
        const ph = await open(browser, 'usage.html', { releases: RELEASES, daily: DAILY, now: NOW, width: 320 });
        await pick(ph.page, 'browser');
        await openWhich(ph.page);
        const over = await ph.page.evaluate(() => [document.documentElement.scrollWidth - document.documentElement.clientWidth,
            document.querySelectorAll('[data-role="ex-plot"] [data-role="uc-point"]').length,
            Math.round(document.querySelector('[data-role="ex-plot"] svg').getBoundingClientRect().right), document.documentElement.clientWidth]);
        ok(over[0] <= 0 && over[1] === 26 && over[2] <= over[3], 'History: at 320px the page and the chart fit without sideways scrolling (' + JSON.stringify(over) + ')');
        await pick(ph.page, 'downloads'); await openWhich(ph.page);
        const over2 = await ph.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        ok(over2 <= 0, 'History: and so does Which downloads, open (' + over2 + ')');
        await ph.ctx.close();
    });

    // Case 5: the site pings and the two new usage tables.
    await runCase('Case 5', async () => {
        const kinds = pings => pings.map(p => p.kind);
        // 5a. Reading the gallery, then hiding the page.
        const g = await open(browser, 'gallery.html', { counts: COUNTS, releases: RELEASES, human: true });
        await g.page.evaluate(() => {
            Object.defineProperty(document, 'visibilityState', { get: () => 'hidden', configurable: true });
            document.dispatchEvent(new Event('visibilitychange'));
            document.dispatchEvent(new Event('visibilitychange'));
            window.dispatchEvent(new Event('pagehide'));
        });
        await g.page.waitForTimeout(300);
        ok(kinds(g.pings).join(',') === 'page:gallery,time:gallery:lt10' && g.pings.every(p => p.method === 'POST' && !p.body),
           'Pings: reading the gallery sends page:gallery on load and one time band on hiding, both empty POSTs, neither twice (' + kinds(g.pings).join(',') + ')');
        ok(g.errors.length === 0, 'Pings: no page error on the gallery');
        await g.ctx.close();
        // 5b. The home page, and a film in one of its tour windows.
        const h = await open(browser, '', { counts: COUNTS, releases: RELEASES, human: true });
        ok(kinds(h.pings).join(',') === 'page:home', 'Pings: the home page is page:home, and nothing else on load (' + kinds(h.pings).join(',') + ')');
        await h.page.evaluate(async () => {
            const sleep = ms => new Promise(r => setTimeout(r, ms));
            const frame = document.querySelector('[data-pandion-data-workspace]');
            const b = document.createElement('button');
            b.setAttribute('aria-label', 'Play');
            frame.appendChild(b);
            await sleep(60);
            for (const l of ['Pause', 'Play', 'Pause']) b.setAttribute('aria-label', l);
            await sleep(60);
            for (const l of ['Replay', 'Play', 'Pause', 'Replay']) b.setAttribute('aria-label', l);
            await sleep(60);
        });
        await h.page.waitForTimeout(300);
        const tk = kinds(h.pings).filter(k => k.startsWith('tour:'));
        ok(tk.join(',') === 'tour:data:start,tour:data:done',
           'Pings: a film\'s play button turning to Pause, then to Replay, sends start and done once each (' + tk.join(',') + ')');
        await h.ctx.close();
        // 5c. The guide copy is page:docs; under automation nothing is sent.
        const d = await open(browser, 'docs/', { counts: COUNTS, releases: RELEASES, human: true });
        ok(kinds(d.pings).join(',') === 'page:docs', 'Pings: the user guide is page:docs (' + kinds(d.pings).join(',') + ')');
        await d.ctx.close();
        const q = await open(browser, 'gallery.html', { counts: COUNTS, releases: RELEASES });
        ok(q.pings.length === 0, 'Pings: a headless browser sends nothing, so probes never count');
        await q.ctx.close();
        // 5d. The usage page: Which pages, a page's chart, and Which films.
        const NOW5 = '2026-11-10T15:00:00Z';
        const SITE_DAILY = { updated: NOW5, hitsSince: '2026-09-25', hitsSinceOf: { launch: '2026-09-25', 'page:gallery': '2026-11-03' },
            hits: { launch: [['2026-09-25', 1]], 'page:gallery': [['2026-11-03', 15], ['2026-11-05', 25]],
                'time:gallery:lt10': [['2026-11-03', 10]], 'time:gallery:lt60': [['2026-11-03', 20]],
                'time:gallery:lt300': [['2026-11-03', 7]], 'time:gallery:ge300': [['2026-11-04', 2]],
                'tour:data:start': [['2026-11-03', 9]], 'tour:data:done': [['2026-11-03', 4]] },
            downloadsSince: null, downloadsChecked: null, downloads: {} };
        const u = await open(browser, 'usage.html', { releases: RELEASES, daily: SITE_DAILY, now: NOW5 });
        await pick(u.page, 'pages'); await openWhich(u.page);
        let ud = await dash(u.page);
        const named = n => (ud.which.rows.find(r => r[0] === n) || []);
        ok(ud.tiles.pages.n === '40' && ud.which && ud.which.rows.length >= 25 && ud.which.buttons === ud.which.rows.length && ud.which.summary === 'Which pages all ' + ud.which.rows.length + ', most read first',
           'Usage: Which pages lists every page, each opening its chart (' + JSON.stringify([ud.tiles.pages.n, ud.which && ud.which.summary]) + ')');
        ok(JSON.stringify(ud.which.rows[0]) === '["Gallery","40","9"]', 'Usage: the most read page comes first, with times read and the minute-or-more sum (' + JSON.stringify(ud.which.rows[0]) + ')');
        ok(JSON.stringify(named('Learn')) === '["Learn","0","0"]', 'Usage: a page never read shows zeros (' + JSON.stringify(named('Learn')) + ')');
        ok(/A reload counts again; a page open in two tabs counts twice\./.test(ud.which.lead || ''), 'Usage: Which pages says what a reading is (' + ud.which.lead + ')');
        await whichRow(u.page, 'Gallery');
        const uc = await card(u.page);
        // All time starts on the page's own first day, 3 Nov, not on the
        // launch counters' first day.
        ok(uc.title === 'Gallery' && uc.total === '40 readings since 3 Nov 2026' && uc.points === 8 && uc.back === '‹ All pages',
           'Usage: the gallery chart counts readings from its own first day, 3 Nov, not the launch counters\' (' + JSON.stringify(uc) + ')');
        await pick(u.page, 'films');
        ud = await dash(u.page);
        ok(ud.which && ud.which.open && ud.which.summary === 'Which films all 5, most started first' && JSON.stringify(ud.which.rows[0]) === '["The Data workspace tour","9","4"]'
           && /played to the end/.test(ud.which.lead || ''),
           'Usage: Which films, still open, puts the most started film first, with played to the end (' + JSON.stringify(ud.which && [ud.which.open, ud.which.summary, ud.which.rows[0]]) + ')');
        ok(u.errors.length === 0, 'Usage: no page error with Which pages and Which films');
        await u.ctx.close();
    });
    // Case 6: where visitors come from.
    await runCase('Case 6', async () => {
        const rows = [];
        const put = (kind, country, region, n) => rows.push({ kind, country, region, n });
        // page: the US (40 = TX 22 + MD 9 + VA 5 + WY 2 + 2 unknown), Canada 12, Britain 7,
        // Singapore 6 (no outline at this scale), Iceland 3 and Japan 1 folded, 2 unknown.
        put('page', 'US', 'TX', 22); put('page', 'US', 'MD', 9); put('page', 'US', 'VA', 5); put('page', 'US', 'WY', 2); put('page', 'US', '', 2);
        put('page', 'CA', '', 12); put('page', 'GB', '', 7); put('page', 'SG', '', 6); put('page', 'IS', '', 3); put('page', 'JP', '', 1); put('page', '', '', 2);
        // launch-day: Germany 8 only; the United States has 3, so no state may show.
        put('launch-day', 'DE', '', 8); put('launch-day', 'US', 'MD', 3);
        // bsky (the Bluesky link): the United States 6, all California, and Britain 2 folded.
        put('bsky', 'US', 'CA', 6); put('bsky', 'GB', '', 2);
        const PLACES = { updated: '2026-11-20T10:00:00Z', since: '2026-11-15', min: 5, kinds: placeSummary(rows) };
        const state = page => page.evaluate(() => {
            const NONE = '#e6ebf1';
            const shaded = key => [...document.querySelectorAll('[data-role="up-' + key + '"] path[data-code]')]
                .filter(p => p.getAttribute('fill') !== NONE).map(p => p.getAttribute('data-code'));
            const uniq = a => [...new Set(a)].sort();
            const rowsOf = key => [...document.querySelectorAll('[data-role="up-' + key + '-rows"] tr')].map(tr => [...tr.querySelectorAll('td')].map(td => td.textContent.trim()));
            const legend = key => [...document.querySelectorAll('[data-role="up-' + key + '-legend"] .up-key')].map(k => k.textContent.trim());
            return {
                summary: (document.querySelector('[data-role="up-summary"]') || {}).textContent || '',
                world: uniq(shaded('world')), us: uniq(shaded('us')),
                worldPaths: document.querySelectorAll('[data-role="up-world"] path').length,
                usPaths: document.querySelectorAll('[data-role="up-us"] path').length,
                worldRows: rowsOf('world'), usRows: rowsOf('us'),
                worldLegend: legend('world'), usLegend: legend('us'),
                pressed: [...document.querySelectorAll('[data-place-kind]')].map(b => b.getAttribute('data-place-kind') + '=' + b.getAttribute('aria-pressed')).join(' '),
                pageW: document.documentElement.scrollWidth, viewW: document.documentElement.clientWidth,
            };
        });
        const a = await open(browser, 'usage.html', { places: PLACES });
        await pick(a.page, 'pages'); await a.page.click('[data-tab="place"]');
        let st = await state(a.page);
        ok(st.worldPaths > 150 && st.usPaths >= 50, 'Places: both maps draw their outlines (' + st.worldPaths + ' countries, ' + st.usPaths + ' states)');
        ok(st.summary === 'Since 15 Nov 2026: 71 page readings from 6 countries.', 'Places: the summary counts every reading and every country, folded ones included (' + st.summary + ')');
        ok(st.world.join() === 'CA,GB,US', 'Places: the world map shades exactly the listed countries with outlines (' + st.world.join() + ')');
        ok(st.us.join() === 'MD,TX,VA', 'Places: the US map shades exactly the listed states (' + st.us.join() + ')');
        const wr = st.worldRows.map(r => r.join(' = '));
        ok(JSON.stringify(wr) === JSON.stringify(['United States = 40', 'Canada = 12', 'United Kingdom = 7', 'Singapore = 6',
            'Other countries, fewer than 5 each (2 countries) = 4', 'Country not known = 2']),
            'Places: the country table lists each place of 5 or more, then other and not known (' + JSON.stringify(wr) + ')');
        const ur = st.usRows.map(r => r.join(' = '));
        ok(JSON.stringify(ur) === JSON.stringify(['Texas = 22', 'Maryland = 9', 'Virginia = 5', 'Other states, fewer than 5 each (1 state) = 2', 'State not known = 2']),
            'Places: the state table likewise (' + JSON.stringify(ur) + ')');
        ok(!/Iceland|Japan|Wyoming/.test(JSON.stringify(st)), 'Places: no place under 5 is named on the page');
        const cd = await dash(a.page);
        ok(cd.tiles.countries.n === '6', 'Places: the Countries tile counts every country, the folded ones too (' + cd.tiles.countries.n + ')');
        ok(st.worldLegend.join(' | ') === '5 to 9 | 10 to 24 | 25 or more | Fewer than 5, or none' &&
           st.usLegend.join(' | ') === '5 to 9 | 10 or more | Fewer than 5, or none',
           'Places: each map has its own key, ending with the pale "fewer than 5, or none" (' + st.worldLegend.join(' | ') + ' / ' + st.usLegend.join(' | ') + ')');
        // The pointer reads a place; an unlisted one reads as fewer than 5, or none.
        const tipAt = async (key, code) => {
            const pt = await a.page.evaluate(([key, code]) => {
                const el = document.querySelector('[data-role="up-' + key + '"] path[data-code="' + code + '"]');
                // the page scrolls smoothly; jump instead, so the box is measured where it lands
                el.scrollIntoView({ block: 'center', behavior: 'instant' });
                const r = el.getBoundingClientRect();
                // a point inside the outline, found by asking the page what is under it
                for (let fy = 0.5; fy < 0.95; fy += 0.1) for (let fx = 0.3; fx < 0.8; fx += 0.1) {
                    const x = r.left + r.width * fx, y = r.top + r.height * fy;
                    const hit = document.elementFromPoint(x, y);
                    if (hit && hit.getAttribute && hit.getAttribute('data-code') === code) return { x, y };
                }
                return null;
            }, [key, code]);
            if (!pt) return 'no point inside ' + code;
            await a.page.mouse.move(pt.x, pt.y);
            await a.page.waitForTimeout(80);
            return a.page.evaluate(key => { const t = document.querySelector('[data-role="up-' + key + '"] .uc-tip'); return t && !t.hidden ? t.textContent : 'hidden'; }, key);
        };
        let t = await tipAt('us', 'TX');
        ok(t === 'Texas22 page readings', 'Places: pointing at Texas reads it (' + t + ')');
        t = await tipAt('us', 'WY');
        ok(t === 'WyomingFewer than 5, or none', 'Places: pointing at Wyoming, folded into other, reads "fewer than 5, or none" (' + t + ')');
        t = await tipAt('world', 'IS');
        ok(t === 'IcelandFewer than 5, or none', 'Places: and Iceland likewise, never its number (' + t + ')');
        // The arrow keys step through the listed places, most first.
        await a.page.mouse.move(2, 2);
        await a.page.focus('[data-role="up-world"]');
        await a.page.keyboard.press('ArrowRight');
        await a.page.waitForTimeout(80);
        let said = await a.page.evaluate(() => document.querySelector('[data-role="up-live"]').textContent);
        ok(said === 'United States, 40 page readings, 1 of 4.', 'Places: the first arrow key reads the most counted place (' + said + ')');
        await a.page.keyboard.press('End');
        await a.page.waitForTimeout(80);
        said = await a.page.evaluate(() => document.querySelector('[data-role="up-live"]').textContent);
        ok(said === 'Singapore, 6 page readings, 4 of 4.', 'Places: End reads the last, a country too small for the outlines (' + said + ')');
        await a.page.keyboard.press('Escape');
        const hiddenAfterEsc = await a.page.evaluate(() => document.querySelector('[data-role="up-world"] .uc-tip').hidden);
        ok(hiddenAfterEsc, 'Places: Escape puts the reading away');
        // Another count: Germany only, and the states withheld.
        await pick(a.page, 'browser');
        st = await state(a.page);
        const pnote = await a.page.evaluate(() => document.querySelector('[data-role="ex-place-note"]').textContent);
        ok(/this map counts the days the app was opened, not every start/.test(pnote), 'Places: the Browser app tile, which counts every start, says its map counts the days the app was opened (' + pnote + ')');
        ok(st.pressed === 'page=false launch-day=true card=false bsky=false', 'Places: the count buttons say which is shown (' + st.pressed + ')');
        ok(st.world.join() === 'DE' && st.us.join() === '', 'Places: browser-days shade Germany alone and no state (' + st.world.join() + ' / ' + st.us.join() + ')');
        ok(/^Since 15 Nov 2026: 11 browser-days \(a browser counts once on each day it opens the app\) from 2 countries\.$/.test(st.summary), 'Places: the summary explains the unit (' + st.summary + ')');
        ok(st.usRows.length === 1 && /fewer than 5 so far, or none, so no state is shown/.test(st.usRows[0][0]),
           'Places: with the United States under 5 the state table says so and lists nothing (' + JSON.stringify(st.usRows) + ')');
        await pick(a.page, 'days');
        const st2 = await state(a.page);
        ok(st2.pressed === 'page=false launch-day=true card=false bsky=false' && st2.world.join() === 'DE', 'Places: the days the app was opened show the same map (' + st2.pressed + ')');
        await pick(a.page, 'card');
        st = await state(a.page);
        ok(st.world.length === 0 && /no card scans have been counted by place yet/.test(st.summary), 'Places: a count with nothing yet says so (' + st.summary + ')');
        await pick(a.page, 'bsky');
        st = await state(a.page);
        ok(st.pressed === 'page=false launch-day=false card=false bsky=true' && st.world.join() === 'US' && st.us.join() === 'CA' &&
           /^Since 15 Nov 2026: 8 Bluesky link visits from 2 countries\.$/.test(st.summary),
           'Places: the Bluesky link has its own map, the United States and California shaded, Britain folded (' + st.pressed + ' / ' + st.world.join() + ' / ' + st.us.join() + ' / ' + st.summary + ')');
        ok(a.errors.length === 0, 'Places: no page errors' + (a.errors.length ? ': ' + a.errors[0] : ''));
        await a.ctx.close();
        // /api/places failing.
        const b = await open(browser, 'usage.html', {});
        await pick(b.page, 'countries');
        st = await state(b.page);
        ok(st.worldPaths > 150 && st.world.length === 0 && /could not be loaded/.test(st.summary),
           'Places: with /api/places down the outlines still draw, all pale, and the summary says so (' + st.summary + ')');
        ok(b.errors.length === 0, 'Places: no page errors when /api/places fails' + (b.errors.length ? ': ' + b.errors[0] : ''));
        await b.ctx.close();
        // A phone.
        const c = await open(browser, 'usage.html', { places: PLACES, width: 320 });
        await pick(c.page, 'pages'); await c.page.click('[data-tab="place"]');
        st = await state(c.page);
        ok(st.pageW <= st.viewW + 1 && st.world.join() === 'CA,GB,US', 'Places: at 320px nothing overflows and the maps still shade (' + st.pageW + '/' + st.viewW + ')');
        await c.ctx.close();
    });
} finally {
    await browser.close();
}
if (fails) { console.log('USAGE COUNTERS: ' + fails + ' failure(s)'); process.exit(1); }
console.log('USAGE COUNTERS: ALL GREEN');
