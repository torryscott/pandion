// The counter Worker's rules, run in Node against the module itself (the
// Cloudflare runtime is not needed: fetch(req, env) is plain JavaScript
// over Request/Response, which Node 18+ has).
//
//   1. a person's browser ping (Origin, same-origin Sec-Fetch, a Chrome
//      User-Agent) is counted once; the reply is 204 with no body
//   2. an old browser with no Sec-Fetch headers but a good Origin counts
//   3. Googlebot, GPTBot, curl and a Python script are not counted
//   4. a cross-site Sec-Fetch-Site or a missing Origin is not counted
//   5. Cloudflare's verified-bot flag drops the ping
//   6. an unknown kind or a GET is not counted (405 on GET)
//   7. /api/counts sums the table per kind, with the earliest day
//   8. without a database: 503 JSON on /api/counts, 204 on a ping
// Every dropped ping still answers 204, so a bot learns nothing.
//
// The daily history (Oct 2026):
//   9. /api/daily groups the table day by day per kind, with the first day
//      counting began, and has no download history before the first check
//  10. which files count as downloads (installers and modules, not update
//      feeds or archives, not drafts), and how a total's growth becomes a
//      day's downloads: growth, a new file, a re-uploaded file, no change
//  11. the hourly job end to end on real SQLite (sql.js, when installed
//      beside playwright; skipped otherwise): baseline, growth, a 304 that
//      costs nothing, a new release and a reset, GitHub refusing, the
//      scheduled() entry point itself, and what /api/daily then reports,
//      including the note every run leaves (refusals and GitHub's rate-limit
//      state too, so a stalled history can be diagnosed from outside).
//
// The site pings (Nov 2026):
//  12. page:<id>, time:<id>:<band> and tour:<id>:start|done count; the
//      same shapes with a wrong case, an empty or over-long id, a path in
//      the id, an unknown band or verb, or an extra part do not; and
//      /api/daily gives each kind its own first day (hitsSinceOf) beside
//      the shared hitsSince.
//
// The printed cards (Nov 2026):
//  13. a phone opening pandionplots.com/card (the QR code) is redirected to
//      the home page and counted once as card, the count written after the
//      redirect goes out; HEAD, prefetch, prerender, a script, a frame, a
//      click from this site, a phone with no Sec-Fetch headers, link
//      previews, crawlers, curl and verified bots are redirected but not
//      counted; a QR app's browser that names itself a scanner counts; no
//      page can ping "card"; no database or a failing one still redirects;
//  14. wrangler.jsonc runs the Worker first for /card, /card/, /bsky,
//      /bsky/ and /api/*: a phone opening /card or /bsky is a navigation,
//      which Cloudflare otherwise answers with the 404 page without
//      running the Worker
//      look-alike paths are the static site; /api/counts and /api/daily
//      carry the card kind like any other.
//
// The Bluesky link (Nov 2026):
//  15. a tap on pandionplots.com/bsky in the Bluesky app, or a click on it
//      on bsky.app in a browser, is redirected to the home page and counted
//      once as bsky (never as card); Bluesky's own link preview (Cardyb),
//      however it asks, a browser that calls itself a scanner (the card's
//      one exception does not apply here), HEAD, prefetch, a script, a
//      click from this site and curl are redirected but not counted; no
//      page can ping "bsky"; no database or a failing one still redirects;
//      look-alike paths are the static site; /api/counts and /api/daily
//      carry the bsky kind.
// Where the counts come from (Nov 2026):
//  16. page readings, launch-day, card scans and Bluesky link visits add
//      one to their place:
//      the country, plus the state for the United States only; every other
//      kind, a bot, a cross-site ping and an uncounted scan add none; an
//      unknown or odd country (XX, Tor's T1, lower case, three letters) and
//      an odd state are kept as unknown; a place write that fails never
//      costs the count itself
//  17. placeSummary: countries and states with 5 or more listed most first,
//      the rest folded into "other" (places and count), unknowns apart, the
//      states withheld while the United States itself has fewer than 5,
//      odd kinds and empty rows ignored; no listed place is under 5
//  18. /api/places end to end on real SQLite (skipped without sql.js): the
//      first place creates its table and notes places_since, a database set
//      up from schema.sql notes it too, the endpoint answers before any place
//      (nothing yet), without a database (503) and with one that fails
//      (503), and its totals match the pings, never listing a place under 5
//
// Usage: node worker/verify-worker.mjs
import worker, { isCountable, isScanCountable, kindOk, totalsFromReleases, downloadIncrements, snapshotDownloads,
    placeOf, placeKindOf, placeSummary, PLACE_MIN } from './index.js';
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : ' FAIL ') + m); if (!c) fails++; };

function mockEnv(rows) {
    // bumps: the kinds counted (INSERT INTO hits); places: the [kind,
    // country, region] each place write carried (they go through batch).
    const bumps = [], places = [];
    const db = {
        prepare: sql => ({
            sql,
            bind: (...a) => ({ sql, args: a, run: async () => { bumps.push(a[0]); return {}; } }),
            all: async () => ({ results: rows || [] }),
        }),
        batch: async list => {
            for (const st of list) if (/INSERT INTO places/.test(st.sql || '')) places.push(st.args);
            return list.map(() => ({ success: true }));
        },
    };
    return { env: { pandion_counts: db, ASSETS: { fetch: async () => new Response('asset', { status: 200 }) } }, bumps, places };
}
const CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Safari/537.36';
function ping(kind, headers, cf) {
    const r = new Request('https://pandionplots.com/api/hit/' + kind, { method: 'POST', headers });
    if (cf) Object.defineProperty(r, 'cf', { value: cf });
    return r;
}
const human = { 'Origin': 'https://pandionplots.com', 'User-Agent': CHROME, 'Sec-Fetch-Site': 'same-origin', 'Sec-Fetch-Mode': 'no-cors' };

// 1
{
    const { env, bumps } = mockEnv();
    const res = await worker.fetch(ping('launch', human), env);
    ok(res.status === 204 && (await res.text()) === '', 'a person\'s ping answers 204 with no body');
    ok(bumps.length === 1 && bumps[0] === 'launch', 'and is counted once as launch (' + JSON.stringify(bumps) + ')');
    ok(isCountable(ping('launch', human)) === true, 'isCountable says yes to it');
}
// 2
{
    const { env, bumps } = mockEnv();
    await worker.fetch(ping('launch-day', { 'Origin': 'https://pandionplots.com', 'User-Agent': 'Mozilla/5.0 (iPad; CPU OS 15_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.6 Mobile/15E148 Safari/604.1' }), env);
    ok(bumps.length === 1 && bumps[0] === 'launch-day', 'an older Safari with no Sec-Fetch headers still counts');
}
// 3
{
    const bots = [
        ['Googlebot', 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'],
        ['GPTBot', 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.0; +https://openai.com/gptbot'],
        ['curl', 'curl/8.4.0'],
        ['python-requests', 'python-requests/2.31'],
        ['a headless browser', 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/129.0.0.0 Safari/537.36'],
    ];
    for (const [name, ua] of bots) {
        const { env, bumps } = mockEnv();
        const res = await worker.fetch(ping('launch', Object.assign({}, human, { 'User-Agent': ua })), env);
        ok(res.status === 204 && bumps.length === 0, name + ' is answered 204 but not counted');
    }
}
// 4
{
    let m = mockEnv();
    await worker.fetch(ping('launch', Object.assign({}, human, { 'Sec-Fetch-Site': 'cross-site' })), m.env);
    ok(m.bumps.length === 0, 'a cross-site Sec-Fetch-Site is not counted');
    m = mockEnv();
    await worker.fetch(ping('launch', { 'User-Agent': CHROME }), m.env);
    ok(m.bumps.length === 0, 'a ping with no Origin or Referer is not counted');
    m = mockEnv();
    await worker.fetch(ping('launch', Object.assign({}, human, { 'Origin': 'https://evil.example' })), m.env);
    ok(m.bumps.length === 0, 'a foreign Origin is not counted');
}
// 5
{
    const { env, bumps } = mockEnv();
    await worker.fetch(ping('launch', human, { verifiedBotCategory: 'Search Engine Crawler' }), env);
    ok(bumps.length === 0, 'Cloudflare\'s verified-bot flag drops the ping');
}
// 6
{
    let m = mockEnv();
    await worker.fetch(ping('install', human), m.env);
    ok(m.bumps.length === 0, 'an unknown kind is not counted');
    m = mockEnv();
    const res = await worker.fetch(new Request('https://pandionplots.com/api/hit/launch', { headers: human }), m.env);
    ok(res.status === 405 && m.bumps.length === 0, 'a GET ping is refused (405) and not counted');
}
// 7
{
    const { env } = mockEnv([{ kind: 'launch', n: 12, since: '2026-09-25' }, { kind: 'portable', n: 3, since: '2026-09-27' }]);
    const res = await worker.fetch(new Request('https://pandionplots.com/api/counts'), env);
    const j = await res.json();
    ok(res.status === 200 && j.launch && j.launch.count === 12 && j.launch.since === '2026-09-25' && j.portable.count === 3, '/api/counts reports each kind with its count and first day (' + JSON.stringify(j) + ')');
    ok(res.headers.get('access-control-allow-origin') === '*' && /max-age=60/.test(res.headers.get('cache-control') || ''), 'and is cacheable for a minute, readable cross-origin');
}
// 8
{
    const env = { ASSETS: { fetch: async () => new Response('asset') } };
    const res = await worker.fetch(new Request('https://pandionplots.com/api/counts'), env);
    ok(res.status === 503, 'without a database /api/counts answers 503');
    const res2 = await worker.fetch(ping('launch', human), env);
    ok(res2.status === 204, 'and a ping still answers 204');
    const res3 = await worker.fetch(new Request('https://pandionplots.com/about.html'), env);
    ok((await res3.text()) === 'asset', 'every other path is the static site');
}
// 9
{
    const answers = {
        hits: [{ day: '2026-09-25', kind: 'launch', n: 5 }, { day: '2026-09-25', kind: 'launch-day', n: 3 },
               { day: '2026-09-27', kind: 'launch', n: 2 }, { day: '2026-09-28', kind: 'portable', n: 1 }],
    };
    const fake = (dlThrows) => ({
        prepare: sql => ({
            all: async () => {
                if (/FROM hits/.test(sql)) return { results: answers.hits };
                if (dlThrows) throw new Error('D1_ERROR: no such table: downloads');
                if (/FROM downloads/.test(sql)) return { results: [{ day: '2026-10-02', asset: 'Pandion-Plots-macOS.dmg', n: 4 }] };
                if (/FROM meta/.test(sql)) return { results: [{ key: 'downloads_since', value: '2026-10-01' }, { key: 'downloads_checked', value: '2026-10-02T09:59:00.000Z' }] };
                return { results: [] };
            },
        }),
    });
    const env = d => ({ pandion_counts: d, ASSETS: { fetch: async () => new Response('asset') } });
    let res = await worker.fetch(new Request('https://pandionplots.com/api/daily'), env(fake(true)));
    let j = await res.json();
    ok(res.status === 200 && j.hitsSince === '2026-09-25', '/api/daily answers with the day counting began (' + j.hitsSince + ')');
    ok(JSON.stringify(j.hits.launch) === '[["2026-09-25",5],["2026-09-27",2]]' && JSON.stringify(j.hits.portable) === '[["2026-09-28",1]]',
       'and each kind day by day, in day order (' + JSON.stringify(j.hits) + ')');
    ok(j.downloadsSince === null && JSON.stringify(j.downloads) === '{}', 'before the first hourly check there is no download history, and no error');
    ok(/max-age=300/.test(res.headers.get('cache-control') || '') && res.headers.get('access-control-allow-origin') === '*', 'it is cacheable for five minutes, readable cross-origin');
    res = await worker.fetch(new Request('https://pandionplots.com/api/daily'), env(fake(false)));
    j = await res.json();
    ok(j.downloadsSince === '2026-10-01' && j.downloadsChecked === '2026-10-02T09:59:00.000Z' && JSON.stringify(j.downloads) === '{"Pandion-Plots-macOS.dmg":[["2026-10-02",4]]}',
       'after it, the download history comes with its first day and the last check (' + JSON.stringify(j.downloads) + ')');
    res = await worker.fetch(new Request('https://pandionplots.com/api/daily'), { ASSETS: { fetch: async () => new Response('asset') } });
    ok(res.status === 503, 'without a database /api/daily answers 503');
}
// 10
{
    const rel = [
        { tag_name: 'v3.2.0', draft: true, assets: [{ name: 'Pandion-Plots-macOS.dmg', download_count: 9 }] },
        { tag_name: 'v3.1.3', assets: [
            { name: 'Pandion-Plots-macOS.dmg', download_count: 16 }, { name: 'Pandion-Plots-Windows-x64.exe', download_count: 26 },
            { name: 'pandion-win-x64.jmo', download_count: 32 }, { name: 'latest.yml', download_count: 300 },
            { name: 'latest-mac.yml', download_count: 300 }, { name: 'Pandion-Plots-macOS.zip', download_count: 3 },
            { name: 'Pandion-Plots-Windows-x64.exe.blockmap', download_count: 4 }] },
    ];
    const t = totalsFromReleases(rel);
    ok(t.length === 3 && t.every(x => x.release === 'v3.1.3') && t.map(x => x.asset).join() === 'Pandion-Plots-macOS.dmg,Pandion-Plots-Windows-x64.exe,pandion-win-x64.jmo',
       'only installers and modules on published releases count (' + t.map(x => x.asset).join(', ') + ')');
    const prev = [{ release: 'v3.1.3', asset: 'Pandion-Plots-macOS.dmg', total: 10 }, { release: 'v3.1.3', asset: 'Pandion-Plots-Windows-x64.exe', total: 40 },
                  { release: 'v3.1.3', asset: 'pandion-win-x64.jmo', total: 32 }];
    const cur = [{ release: 'v3.1.3', asset: 'Pandion-Plots-macOS.dmg', total: 16 }, { release: 'v3.1.3', asset: 'Pandion-Plots-Windows-x64.exe', total: 3 },
                 { release: 'v3.1.3', asset: 'pandion-win-x64.jmo', total: 32 }, { release: 'v3.2.0', asset: 'Pandion-Plots-macOS.dmg', total: 2 }];
    const r = downloadIncrements(prev, cur);
    ok(r.increments['Pandion-Plots-macOS.dmg'] === 8, 'growth on an old release and a new release\'s file add up per file name (6 + 2 = ' + r.increments['Pandion-Plots-macOS.dmg'] + ')');
    ok(r.increments['Pandion-Plots-Windows-x64.exe'] === 3, 'a total that went down was re-uploaded: everything it shows now is new (' + r.increments['Pandion-Plots-Windows-x64.exe'] + ')');
    ok(!('pandion-win-x64.jmo' in r.increments) && r.changed.length === 3, 'an unchanged file adds nothing and is not rewritten (' + r.changed.length + ' totals changed)');
}
// 11
{
    let initSqlJs = null;
    for (const base of [process.env.GB2_NODE_BASE, process.cwd(), '/private/tmp', '/tmp'].filter(Boolean)) {
        try { initSqlJs = createRequire(path.join(base, 'x.js'))('sql.js'); break; } catch { /* next */ }
    }
    if (!initSqlJs) {
        console.log('  --  the hourly job on real SQLite skipped: sql.js is not installed (npm install sql.js beside playwright)');
    } else {
        const SQL = await initSqlJs();
        const sdb = new SQL.Database();
        sdb.exec(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'schema.sql'), 'utf8'));
        // A D1 stand-in over SQLite: prepare/bind/run/all/first, and batch as one transaction.
        const stmt = (sql, params = []) => ({
            sql, params,
            bind: (...p) => stmt(sql, p),
            run: async () => { sdb.run(sql, params); return { success: true }; },
            all: async () => { const st = sdb.prepare(sql); st.bind(params); const results = []; while (st.step()) results.push(st.getAsObject()); st.free(); return { results }; },
            first: async col => { const st = sdb.prepare(sql); st.bind(params); const row = st.step() ? st.getAsObject() : null; st.free(); return row ? (col ? row[col] : row) : null; },
        });
        const d1 = { prepare: sql => stmt(sql), batch: async list => {
            sdb.run('BEGIN');
            try { for (const s of list) sdb.run(s.sql, s.params); sdb.run('COMMIT'); } catch (e) { sdb.run('ROLLBACK'); throw e; }
            return list.map(() => ({ success: true }));
        } };
        const env = { pandion_counts: d1, ASSETS: { fetch: async () => new Response('asset') } };
        const rows = sql => { const r = sdb.exec(sql); return r.length ? r[0].values : []; };
        const sent = [];
        let reply = null;
        const gh = async (url, init) => { sent.push(init.headers); return reply(); };
        const json = (body, etag) => () => new Response(JSON.stringify(body), { status: 200, headers: etag ? { ETag: etag } : {} });
        const at = iso => Date.parse(iso);
        const rel = (tag, files) => ({ tag_name: tag, assets: Object.entries(files).map(([name, n]) => ({ name, download_count: n })) });

        reply = json([rel('v3.1.3', { 'Pandion-Plots-macOS.dmg': 100, 'pandion-win-x64.jmo': 30, 'latest.yml': 999 }), rel('v3.1.0', { 'Pandion-Plots-macOS.dmg': 20 })], 'W/"a"');
        let r = await snapshotDownloads(env, at('2026-10-01T10:59:00Z'), gh);
        ok(r.status === 'baseline' && r.files === 3 && rows('SELECT COUNT(*) FROM downloads')[0][0] === 0, 'the first check notes the totals and records no downloads (' + JSON.stringify(r) + ')');
        ok(rows("SELECT value FROM meta WHERE key = 'downloads_since'")[0][0] === '2026-10-01', 'and marks the day the history starts');
        const note = () => JSON.parse(rows("SELECT value FROM meta WHERE key = 'downloads_last_run'")[0][0]);
        ok(note().status === 'baseline' && note().files === 3 && note().at === '2026-10-01T10:59:00.000Z', 'and leaves a note of what it did (' + JSON.stringify(note()) + ')');
        ok(!sent[0]['If-None-Match'] && /pandionplots/.test(sent[0]['User-Agent']) && !sent[0].Authorization, 'it names itself to GitHub and sends no token it does not have');

        reply = json([rel('v3.1.3', { 'Pandion-Plots-macOS.dmg': 103, 'pandion-win-x64.jmo': 31, 'latest.yml': 1500 }), rel('v3.1.0', { 'Pandion-Plots-macOS.dmg': 21 })], 'W/"b"');
        r = await snapshotDownloads(env, at('2026-10-01T11:59:00Z'), gh);
        ok(r.status === 'recorded' && r.downloads === 5, 'the next check records the growth (' + JSON.stringify(r) + ')');
        ok(JSON.stringify(rows("SELECT day, asset, n FROM downloads ORDER BY asset")) === '[["2026-10-01","Pandion-Plots-macOS.dmg",4],["2026-10-01","pandion-win-x64.jmo",1]]',
           'per file name, summed across releases, on that day (' + JSON.stringify(rows('SELECT day, asset, n FROM downloads ORDER BY asset')) + ')');
        ok(sent[1]['If-None-Match'] === 'W/"a"', 'and asks GitHub only for what changed since the last answer');

        reply = () => new Response(null, { status: 304 });
        r = await snapshotDownloads(env, at('2026-10-01T12:59:00Z'), gh);
        ok(r.status === 'unchanged' && sent[2]['If-None-Match'] === 'W/"b"' && rows('SELECT SUM(n) FROM downloads')[0][0] === 5, 'an unchanged answer (304) records nothing');
        ok(note().status === 'unchanged', 'but its note says the check ran (' + JSON.stringify(note()) + ')');

        reply = json([rel('v3.2.0', { 'Pandion-Plots-macOS.dmg': 2 }), rel('v3.1.3', { 'Pandion-Plots-macOS.dmg': 103, 'pandion-win-x64.jmo': 0 }), rel('v3.1.0', { 'Pandion-Plots-macOS.dmg': 21 })], 'W/"c"');
        r = await snapshotDownloads(env, at('2026-10-02T00:59:00Z'), gh);
        ok(r.status === 'recorded' && r.downloads === 2, 'a new release counts from zero, and a re-uploaded file that reads 0 adds nothing (' + JSON.stringify(r) + ')');
        ok(JSON.stringify(rows("SELECT n FROM downloads WHERE day = '2026-10-02'")) === '[[2]]', 'on the new day');

        reply = () => new Response('{"message":"API rate limit exceeded"}', { status: 403,
            headers: { 'X-RateLimit-Limit': '60', 'X-RateLimit-Remaining': '0', 'X-RateLimit-Reset': String(Date.parse('2026-10-02T02:30:00Z') / 1000) } });
        const before = JSON.stringify(rows('SELECT * FROM downloads')) + JSON.stringify(rows('SELECT * FROM download_totals'));
        r = await snapshotDownloads(env, at('2026-10-02T01:59:00Z'), gh);
        ok(r.status === 'github-403' && before === JSON.stringify(rows('SELECT * FROM downloads')) + JSON.stringify(rows('SELECT * FROM download_totals')),
           'GitHub refusing changes nothing; the next hour catches up');
        const refused = note();
        ok(refused.status === 'github-403' && refused.remaining === 0 && refused.limit === 60 && refused.reset === '2026-10-02T02:30:00.000Z' && refused.authenticated === false,
           'a refusal is noted with GitHub\'s allowance and whether a token was sent (' + JSON.stringify(refused) + ')');

        // The real entry point, with fetch and a token as Cloudflare would provide them.
        const realFetch = globalThis.fetch;
        globalThis.fetch = gh;
        reply = json([rel('v3.2.0', { 'Pandion-Plots-macOS.dmg': 5 }), rel('v3.1.3', { 'Pandion-Plots-macOS.dmg': 103, 'pandion-win-x64.jmo': 1 }), rel('v3.1.0', { 'Pandion-Plots-macOS.dmg': 21 })], 'W/"d"');
        const waits = [];
        const logs = []; const realLog = console.log; console.log = (...a) => logs.push(a.join(' '));
        try {
            await worker.scheduled({ scheduledTime: at('2026-10-02T02:59:00Z'), cron: '59 * * * *' }, Object.assign({ GITHUB_TOKEN: 'test-token' }, env), { waitUntil: p => waits.push(p) });
            await Promise.all(waits);
        } finally { globalThis.fetch = realFetch; console.log = realLog; }
        ok(waits.length === 1 && logs.some(l => /download history: .*"recorded"/.test(l)), 'scheduled() runs the check and logs what it did (' + logs.join(' | ') + ')');
        ok(sent[sent.length - 1].Authorization === 'Bearer test-token', 'a GITHUB_TOKEN secret, when set, is sent');

        const res = await worker.fetch(new Request('https://pandionplots.com/api/daily'), env);
        const j = await res.json();
        ok(j.downloadsSince === '2026-10-01' && j.downloadsChecked === '2026-10-02T02:59:00.000Z', '/api/daily reports when the history starts and the last check (' + j.downloadsSince + ', ' + j.downloadsChecked + ')');
        ok(j.downloadsLastRun && j.downloadsLastRun.status === 'recorded' && j.downloadsLastRun.downloads === 4, 'and the last run\'s note (' + JSON.stringify(j.downloadsLastRun) + ')');
        ok(JSON.stringify(j.downloads['Pandion-Plots-macOS.dmg']) === '[["2026-10-01",4],["2026-10-02",5]]' && JSON.stringify(j.downloads['pandion-win-x64.jmo']) === '[["2026-10-01",1],["2026-10-02",1]]',
           'and each file day by day (' + JSON.stringify(j.downloads) + ')');
        // the counters' own table, on the same database
        sdb.run("INSERT INTO hits (day, kind, n) VALUES ('2026-09-25', 'launch', 3), ('2026-09-26', 'launch', 1)");
        const pingRes = await worker.fetch(ping('launch', human), env);
        const today = new Date().toISOString().slice(0, 10);
        ok(pingRes.status === 204 && rows("SELECT n FROM hits WHERE kind = 'launch' AND day = '" + today + "'")[0][0] === 1, 'a ping still lands on today\'s row in the same database');
        const j2 = await (await worker.fetch(new Request('https://pandionplots.com/api/daily'), env)).json();
        ok(j2.hitsSince === '2026-09-25' && j2.hits.launch.length === 3, '/api/daily lists the counters\' days from the first (' + JSON.stringify(j2.hits.launch) + ')');
    }
}
// 12
{
    const { env, bumps } = mockEnv();
    const good = ['page:gallery', 'page:home', 'page:learn-data', 'page:workshop-7', 'time:gallery:lt10',
                  'time:learn-data:ge300', 'tour:data:start', 'tour:three-rules:done'];
    for (const k of good) await worker.fetch(ping(k, human), env);
    ok(bumps.length === good.length && bumps.join(',') === good.join(','),
       'the page, time-band and film kinds count, as sent (' + bumps.length + ' of ' + good.length + ')');
    const bad = ['page:', 'page:Gallery', 'page:../x', 'page:' + 'a'.repeat(41), 'page:gallery.html', 'page:gallery:x',
                 'time:gallery:lt5', 'time:gallery', 'time::lt10', 'tour:data:open', 'tour:data', 'tour:Data:start',
                 'pages:gallery', 'PAGE:home', ' page:home'];
    const before = bumps.length;
    for (const k of bad) {
        const res = await worker.fetch(ping(k, human), env);
        if (res.status !== 204) ok(false, 'a dropped kind still answers 204 (' + k + ' -> ' + res.status + ')');
    }
    ok(bumps.length === before, 'and nothing merely shaped like them does (' + bad.length + ' tried, all 204)');
    ok(kindOk('launch') && kindOk('launch-day') && kindOk('portable') && !kindOk('launch '),
       'kindOk keeps the three original kinds, exactly');
    const { env: env2 } = mockEnv([
        { day: '2026-09-25', kind: 'launch', n: 3 }, { day: '2026-09-26', kind: 'launch', n: 1 },
        { day: '2026-11-03', kind: 'page:gallery', n: 2 }, { day: '2026-11-04', kind: 'page:gallery', n: 5 },
        { day: '2026-11-04', kind: 'tour:data:start', n: 1 }]);
    const j = await (await worker.fetch(new Request('https://pandionplots.com/api/daily'), env2)).json();
    ok(j.hitsSince === '2026-09-25' && j.hitsSinceOf.launch === '2026-09-25' && j.hitsSinceOf['page:gallery'] === '2026-11-03' &&
       j.hitsSinceOf['tour:data:start'] === '2026-11-04',
       '/api/daily keeps the shared first day and gives each kind its own (' + JSON.stringify(j.hitsSinceOf) + ')');
    ok(JSON.stringify(j.hits['page:gallery']) === '[["2026-11-03",2],["2026-11-04",5]]', 'and lists a page kind day by day');
    // /api/counts reads rows the database has already summed per kind
    // (the mock hands back whatever rows it holds), so give it that shape.
    const { env: env3 } = mockEnv([{ kind: 'page:gallery', n: 7, since: '2026-11-03' }, { kind: 'launch', n: 4, since: '2026-09-25' }]);
    const c = await (await worker.fetch(new Request('https://pandionplots.com/api/counts'), env3)).json();
    ok(c['page:gallery'] && c['page:gallery'].count === 7 && c['page:gallery'].since === '2026-11-03',
       '/api/counts carries a page kind with its first day like any other (' + JSON.stringify(c['page:gallery']) + ')');
}
// 13
{
    const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
    const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36';
    // What a phone's browser sends when the camera hands it the address.
    const scan = { 'User-Agent': IPHONE, 'Sec-Fetch-Site': 'none', 'Sec-Fetch-Mode': 'navigate', 'Sec-Fetch-Dest': 'document', 'Sec-Fetch-User': '?1' };
    const visit = (p, headers, { method, cf } = {}) => {
        const r = new Request('https://pandionplots.com' + p, { method: method || 'GET', headers });
        if (cf) Object.defineProperty(r, 'cf', { value: cf });
        return r;
    };
    const HOME = 'https://pandionplots.com/';
    let m = mockEnv();
    let res = await worker.fetch(visit('/card', scan), m.env);
    ok(res.status === 302 && res.headers.get('location') === HOME && (await res.text()) === '',
       'a scan of the card goes straight on to the home page (' + res.status + ' to ' + res.headers.get('location') + ')');
    ok(/no-store/.test(res.headers.get('cache-control') || ''), 'and nothing may keep the redirect, so the next scan comes back to be counted');
    ok(m.bumps.length === 1 && m.bumps[0] === 'card', 'and it is counted once as card (' + JSON.stringify(m.bumps) + ')');
    ok(isScanCountable(visit('/card', scan)) === true, 'isScanCountable says yes to it');
    m = mockEnv();
    await worker.fetch(visit('/card', Object.assign({}, scan, { 'User-Agent': ANDROID })), m.env);
    await worker.fetch(visit('/card', Object.assign({}, scan, { 'Sec-Fetch-Site': 'cross-site' })), m.env);
    await worker.fetch(visit('/card', Object.assign({}, scan, { 'User-Agent': ANDROID.replace('Pixel 8)', 'Pixel 8; wv)') + ' QRScanner/3.1' })), m.env);
    ok(m.bumps.length === 3, 'an Android phone, a page opened from another app or site, and a QR app\'s own browser that names itself a scanner all count (' + m.bumps.length + ' of 3)');
    m = mockEnv();
    for (const p of ['/card/', '/CARD', '/Card?from=aera']) {
        res = await worker.fetch(visit(p, scan), m.env);
        if (res.status !== 302 || res.headers.get('location') !== HOME) ok(false, p + ' redirects home (' + res.status + ')');
    }
    ok(m.bumps.length === 3, '/card/, /CARD and /Card?from=... count and redirect the same (' + m.bumps.length + ' of 3)');
    m = mockEnv(); const waits = [];
    res = await worker.fetch(visit('/card', scan), m.env, { waitUntil: p => waits.push(p) });
    const countedBefore = m.bumps.length;
    await Promise.all(waits);
    ok(res.status === 302 && waits.length === 1 && m.bumps.length === 1,
       'on Cloudflare the count rides waitUntil, so the redirect never waits on the database (' + countedBefore + ' then ' + m.bumps.length + ')');
    const notCounted = [
        ['a HEAD request', visit('/card', scan, { method: 'HEAD' })],
        ['a prefetch (Sec-Purpose)', visit('/card', Object.assign({}, scan, { 'Sec-Purpose': 'prefetch' }))],
        ['a prerender', visit('/card', Object.assign({}, scan, { 'Sec-Purpose': 'prefetch;prerender' }))],
        ['an old-style prefetch (Purpose)', visit('/card', Object.assign({}, scan, { 'Purpose': 'prefetch' }))],
        ['a preview (X-Purpose)', visit('/card', Object.assign({}, scan, { 'X-Purpose': 'preview' }))],
        ['a script fetching it', visit('/card', Object.assign({}, scan, { 'Sec-Fetch-Mode': 'cors', 'Sec-Fetch-Dest': 'empty' }))],
        ['the address inside another page', visit('/card', Object.assign({}, scan, { 'Sec-Fetch-Dest': 'iframe' }))],
        ['a click from this site\'s own pages', visit('/card', Object.assign({}, scan, { 'Sec-Fetch-Site': 'same-origin' }))],
        ['a phone too old to send Sec-Fetch headers', visit('/card', { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.6 Mobile/15E148 Safari/604.1' })],
        ['an address-guessing tool posing as an old browser', visit('/card', { 'User-Agent': 'Mozilla/4.0 (compatible; MSIE 6.0; Windows NT 5.1)' })],
        ['a link preview (iMessage, Facebook)', visit('/card', Object.assign({}, scan, { 'User-Agent': 'facebookexternalhit/1.1 Facebot Twitterbot/1.0' }))],
        ['a WhatsApp preview', visit('/card', { 'User-Agent': 'WhatsApp/2.23.20.0' })],
        ['Slack unfurling', visit('/card', { 'User-Agent': 'Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)' })],
        ['Googlebot', visit('/card', Object.assign({}, scan, { 'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' }))],
        ['a headless browser', visit('/card', Object.assign({}, scan, { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/129.0.0.0 Safari/537.36' }))],
        ['curl', visit('/card', { 'User-Agent': 'curl/8.4.0' })],
        ['no User-Agent', visit('/card', { 'Sec-Fetch-Site': 'none', 'Sec-Fetch-Mode': 'navigate', 'Sec-Fetch-Dest': 'document' })],
        ['a Cloudflare verified bot', visit('/card', scan, { cf: { verifiedBotCategory: 'Monitoring & Analytics' } })],
    ];
    let quiet = 0;
    for (const [name, req] of notCounted) {
        const mm = mockEnv();
        const r = await worker.fetch(req, mm.env);
        if (r.status === 302 && r.headers.get('location') === HOME && mm.bumps.length === 0) quiet++;
        else ok(false, name + ' should be redirected but not counted (' + r.status + ', ' + mm.bumps.length + ' counted)');
    }
    ok(quiet === notCounted.length, 'redirected home but not counted: ' + notCounted.map(x => x[0]).join(', ') + ' (' + quiet + ' of ' + notCounted.length + ')');
    m = mockEnv();
    await worker.fetch(ping('card', human), m.env);
    ok(m.bumps.length === 0 && !kindOk('card'), 'no page can ping the card count: only opening /card counts');
    res = await worker.fetch(visit('/card', scan), { ASSETS: { fetch: async () => new Response('asset') } });
    ok(res.status === 302 && res.headers.get('location') === HOME, 'without a database the card still goes home');
    const refusing = { pandion_counts: { prepare: () => ({ bind: () => ({ run: async () => { throw new Error('D1_ERROR: daily quota'); } }) }) },
                       ASSETS: { fetch: async () => new Response('asset') } };
    res = await worker.fetch(visit('/card', scan), refusing);
    ok(res.status === 302 && res.headers.get('location') === HOME, 'and a database that refuses the write still sends the scan home');
    let lookalike = 0;
    const paths = ['/cards', '/card/aera', '/cardx', '/card.html', '/x/card', '/api/card'];
    for (const p of paths) {
        const mm = mockEnv();
        const r = await worker.fetch(visit(p, scan), mm.env);
        if (r.status === 200 && (await r.text()) === 'asset' && mm.bumps.length === 0) lookalike++;
        else ok(false, p + ' should be the static site');
    }
    ok(lookalike === paths.length, 'look-alike paths are the static site, uncounted: ' + paths.join(', '));
    m = mockEnv();
    res = await worker.fetch(visit('/card', scan, { method: 'POST' }), m.env);
    ok(res.status === 200 && (await res.text()) === 'asset' && m.bumps.length === 0, 'a POST to /card is no scan: the static site answers it');
    const { env: envC } = mockEnv([{ kind: 'card', n: 12, since: '2026-11-08' }]);
    const cj = await (await worker.fetch(new Request('https://pandionplots.com/api/counts'), envC)).json();
    ok(cj.card && cj.card.count === 12 && cj.card.since === '2026-11-08', '/api/counts carries the card kind with its first day (' + JSON.stringify(cj.card) + ')');
    const { env: envD } = mockEnv([{ day: '2026-09-25', kind: 'launch', n: 3 }, { day: '2026-11-08', kind: 'card', n: 4 }, { day: '2026-11-09', kind: 'card', n: 1 }]);
    const dj = await (await worker.fetch(new Request('https://pandionplots.com/api/daily'), envD)).json();
    ok(dj.hitsSinceOf.card === '2026-11-08' && JSON.stringify(dj.hits.card) === '[["2026-11-08",4],["2026-11-09",1]]',
       '/api/daily lists the scans day by day from their own first day (' + JSON.stringify(dj.hits.card) + ')');
}
{
    // 16. Which counts carry a place, and what is kept of it.
    const at = (country, regionCode) => { const cf = {}; if (country !== undefined) cf.country = country; if (regionCode !== undefined) cf.regionCode = regionCode; return cf; };
    const place = async (kind, cf, headers) => {
        const m = mockEnv();
        const res = await worker.fetch(ping(kind, headers || human, cf), m.env);
        return { status: res.status, bumps: m.bumps, places: m.places };
    };
    let r = await place('page:home', at('US', 'TX'));
    ok(r.status === 204 && r.bumps.join() === 'page:home' && JSON.stringify(r.places) === '[["page","US","TX"]]',
       'a page reading from Texas is counted and adds one to page, US, TX (' + JSON.stringify(r.places) + ')');
    r = await place('page:learn-data', at('DE', 'BE'));
    ok(JSON.stringify(r.places) === '[["page","DE",""]]', 'every page counts as one kind, "page", and no region is kept outside the United States (' + JSON.stringify(r.places) + ')');
    r = await place('launch-day', at('CA', 'ON'));
    ok(r.bumps.join() === 'launch-day' && JSON.stringify(r.places) === '[["launch-day","CA",""]]', 'a browser opening the app (launch-day) adds one to its country (' + JSON.stringify(r.places) + ')');
    let none = [];
    for (const k of ['launch', 'portable', 'time:home:lt10', 'tour:data:start']) {
        const q = await place(k, at('US', 'TX'));
        if (!(q.bumps.join() === k && q.places.length === 0)) none.push(k + ' ' + JSON.stringify(q));
    }
    ok(none.length === 0, 'every start, the portable download click, time bands and film pings are counted but carry no place' + (none.length ? ': ' + none.join('; ') : ''));
    r = await place('page:home', at('US', 'TX'), Object.assign({}, human, { 'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' }));
    ok(r.bumps.length === 0 && r.places.length === 0, 'a crawler is neither counted nor placed');
    r = await place('page:home', at('US', 'TX'), Object.assign({}, human, { 'Sec-Fetch-Site': 'cross-site' }));
    ok(r.bumps.length === 0 && r.places.length === 0, 'a cross-site ping is neither counted nor placed');
    r = await place('page:home', Object.assign(at('US', 'TX'), { verifiedBotCategory: 'Search Engine Crawler' }));
    ok(r.bumps.length === 0 && r.places.length === 0, 'a Cloudflare verified bot is neither counted nor placed');
    const odd = [[at('XX', 'TX'), ''], [at('T1'), ''], [at(), ''], [at('us', 'TX'), ''], [at('USA', 'TX'), ''], [at(840), '']];
    const oddBad = [];
    for (const [cf] of odd) {
        const q = await place('page:home', cf);
        if (JSON.stringify(q.places) !== '[["page","",""]]') oddBad.push(JSON.stringify(cf) + ' -> ' + JSON.stringify(q.places));
    }
    ok(oddBad.length === 0, 'an unknown country (XX), Tor (T1), none, lower case, three letters or a number are kept as unknown' + (oddBad.length ? ': ' + oddBad.join('; ') : ''));
    const oddSt = [];
    for (const rc of ['tx', 'TEX', '', undefined, 7, 'T']) {
        const q = await place('page:home', at('US', rc));
        if (JSON.stringify(q.places) !== '[["page","US",""]]') oddSt.push(JSON.stringify(rc) + ' -> ' + JSON.stringify(q.places));
    }
    ok(oddSt.length === 0, 'an odd or missing state code is kept as an unknown state' + (oddSt.length ? ': ' + oddSt.join('; ') : ''));
    ok(JSON.stringify(placeOf(new Request('https://x'))) === '{"country":"","region":""}', 'a request with no cf at all (local development) is unknown on both');
    ok(placeKindOf('page:home') === 'page' && placeKindOf('launch-day') === 'launch-day' && placeKindOf('card') === 'card' &&
       placeKindOf('bsky') === 'bsky' && placeKindOf('launch') === null && placeKindOf('time:home:lt10') === null && placeKindOf('pagex') === null,
       'only page readings, launch-day, card scans and Bluesky link visits have a place kind');
    // A database that takes the count but refuses the place write.
    const bumps2 = [];
    const half = { pandion_counts: {
        prepare: sql => ({ sql, bind: (...a) => ({ sql, args: a, run: async () => { bumps2.push(a[0]); return {}; } }) }),
        batch: async () => { throw new Error('D1_ERROR: something else'); },
    }, ASSETS: { fetch: async () => new Response('asset') } };
    const hr = await worker.fetch(ping('page:home', human, at('US', 'TX')), half);
    ok(hr.status === 204 && bumps2.join() === 'page:home', 'a place write that fails still leaves the count written and answers 204');
    // The card scan carries its place too, after the redirect.
    const m = mockEnv();
    const scanReq = new Request('https://pandionplots.com/card', { headers: {
        'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
        'Sec-Fetch-Site': 'none', 'Sec-Fetch-Mode': 'navigate', 'Sec-Fetch-Dest': 'document' } });
    Object.defineProperty(scanReq, 'cf', { value: at('US', 'MD') });
    const sres = await worker.fetch(scanReq, m.env);
    ok(sres.status === 302 && m.bumps.join() === 'card' && JSON.stringify(m.places) === '[["card","US","MD"]]',
       'a card scan from Maryland is counted and adds one to card, US, MD (' + JSON.stringify(m.places) + ')');
    const m2 = mockEnv();
    const pre = new Request('https://pandionplots.com/card', { headers: { 'User-Agent': scanReq.headers.get('User-Agent'),
        'Sec-Fetch-Site': 'none', 'Sec-Fetch-Mode': 'navigate', 'Sec-Fetch-Dest': 'document', 'Sec-Purpose': 'prefetch' } });
    Object.defineProperty(pre, 'cf', { value: at('US', 'MD') });
    await worker.fetch(pre, m2.env);
    ok(m2.bumps.length === 0 && m2.places.length === 0, 'an uncounted scan (a prefetch) adds no place either');
    // The Bluesky link carries its place the same way, through the same LINKS handler.
    const m3 = mockEnv();
    const tap = new Request('https://pandionplots.com/bsky', { headers: {
        'User-Agent': scanReq.headers.get('User-Agent'),
        'Sec-Fetch-Site': 'none', 'Sec-Fetch-Mode': 'navigate', 'Sec-Fetch-Dest': 'document' } });
    Object.defineProperty(tap, 'cf', { value: at('GB', 'ENG') });
    const tres = await worker.fetch(tap, m3.env);
    ok(tres.status === 302 && m3.bumps.join() === 'bsky' && JSON.stringify(m3.places) === '[["bsky","GB",""]]',
       'a Bluesky link visit from Britain is counted and adds one to bsky, GB, with no region kept (' + JSON.stringify(m3.places) + ')');
    const m4 = mockEnv();
    const card4 = new Request('https://pandionplots.com/bsky', { headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; Bluesky Cardyb/1.1; +mailto:support@bsky.app)' } });
    Object.defineProperty(card4, 'cf', { value: Object.assign(at('US', 'CA'), { verifiedBotCategory: 'Page Preview' }) });
    await worker.fetch(card4, m4.env);
    ok(m4.bumps.length === 0 && m4.places.length === 0, "Bluesky's link preview adds neither a count nor a place");
}
{
    // 17. What /api/places may say, as a pure function.
    const rows = [
        { kind: 'page', country: 'US', region: 'TX', n: 7 },
        { kind: 'page', country: 'US', region: 'CA', n: 3 },
        { kind: 'page', country: 'US', region: '', n: 2 },
        { kind: 'page', country: 'US', region: 'NY', n: 5 },
        { kind: 'page', country: 'CA', region: '', n: 9 },
        { kind: 'page', country: 'DE', region: '', n: 4 },
        { kind: 'page', country: 'FR', region: '', n: 1 },
        { kind: 'page', country: '', region: '', n: 2 },
        { kind: 'page', country: 'JP', region: '', n: 0 },
        { kind: 'page', country: 'IT', region: '', n: -3 },
        { kind: 'launch-day', country: 'US', region: 'TX', n: 3 },
        { kind: 'launch-day', country: 'GB', region: '', n: 6 },
        { kind: 'card', country: 'US', region: 'MD', n: 2 },
        { kind: 'launch', country: 'US', region: 'TX', n: 100 },
        { kind: 'page', country: 'AU', region: '', n: 9 },
    ];
    const S = placeSummary(rows);
    ok(PLACE_MIN === 5, 'the smallest count a place may show is 5');
    ok(Object.keys(S).join() === 'page,launch-day,card,bsky', 'four kinds, nothing else (an odd kind in the table is ignored)');
    const pg = S.page;
    ok(pg.total === 42, 'page total sums every row of the kind, unknown and small places included (' + pg.total + ')');
    ok(JSON.stringify(pg.countries) === '[["US",17],["AU",9],["CA",9]]', 'countries with 5 or more, most first, a tie in code order (' + JSON.stringify(pg.countries) + ')');
    ok(JSON.stringify(pg.otherCountries) === '{"places":2,"n":5}' && pg.unknownCountry === 2,
       'countries under 5 fold into other (2 places, 5) and unknowns stay apart (' + JSON.stringify(pg.otherCountries) + ', ' + pg.unknownCountry + ')');
    ok(JSON.stringify(pg.states) === '[["TX",7],["NY",5]]' && JSON.stringify(pg.otherStates) === '{"places":1,"n":3}' && pg.unknownState === 2,
       'states with 5 or more listed, the rest folded, unknown states apart (' + JSON.stringify(pg.states) + ')');
    const ld = S['launch-day'];
    ok(ld.total === 9 && JSON.stringify(ld.countries) === '[["GB",6]]' && JSON.stringify(ld.otherCountries) === '{"places":1,"n":3}',
       'launch-day: Britain listed, the United States (3) folded into other');
    ok(ld.states.length === 0 && ld.otherStates.n === 0 && ld.otherStates.places === 0 && ld.unknownState === 0,
       'and with the United States under 5 its states are withheld entirely, so they cannot give its count away');
    const cd = S.card;
    ok(cd.total === 2 && cd.countries.length === 0 && cd.otherCountries.n === 2 && cd.states.length === 0, 'two card scans: one other country, no states');
    let under = [];
    for (const k of Object.keys(S)) for (const list of [S[k].countries, S[k].states]) for (const [code, n] of list) if (n < PLACE_MIN) under.push(k + ':' + code + '=' + n);
    ok(under.length === 0, 'no listed place has fewer than 5' + (under.length ? ': ' + under.join() : ''));
    const E = placeSummary([]);
    ok(E.page.total === 0 && E.page.countries.length === 0 && E.card.unknownCountry === 0 && E.bsky.total === 0, 'no rows: four empty kinds');
}
{
    // 18. /api/places end to end on real SQLite.
    let initSqlJs = null;
    for (const base of [process.env.GB2_NODE_BASE, process.cwd(), '/private/tmp', '/tmp'].filter(Boolean)) {
        try { initSqlJs = createRequire(path.join(base, 'x.js'))('sql.js'); break; } catch { /* next */ }
    }
    const api = async env => { const res = await worker.fetch(new Request('https://pandionplots.com/api/places'), env); return { res, j: await res.json() }; };
    let q = await api({ ASSETS: { fetch: async () => new Response('asset') } });
    ok(q.res.status === 503 && q.res.headers.get('cache-control') === 'no-store', '/api/places without a database answers 503, not stored');
    const failing = { pandion_counts: { prepare: () => ({ all: async () => { throw new Error('D1_ERROR: storage unavailable'); } }) }, ASSETS: { fetch: async () => new Response('asset') } };
    q = await api(failing);
    ok(q.res.status === 503, '/api/places with a database that fails answers 503');
    if (!initSqlJs) {
        console.log('  --  /api/places on real SQLite skipped: sql.js is not installed (npm install sql.js beside playwright)');
    } else {
        const SQL = await initSqlJs();
        const shim = sdb => {
            const stmt = (sql, params = []) => ({
                sql, params,
                bind: (...p) => stmt(sql, p),
                run: async () => { sdb.run(sql, params); return { success: true }; },
                all: async () => { const st = sdb.prepare(sql); st.bind(params); const results = []; while (st.step()) results.push(st.getAsObject()); st.free(); return { results }; },
            });
            return { prepare: sql => stmt(sql), batch: async list => {
                sdb.run('BEGIN');
                try { for (const st of list) sdb.run(st.sql, st.params); sdb.run('COMMIT'); } catch (e) { sdb.run('ROLLBACK'); throw e; }
                return list.map(() => ({ success: true }));
            } };
        };
        const today = new Date().toISOString().slice(0, 10);
        // A database from before places existed: only the day counts.
        const old = new SQL.Database();
        old.run("CREATE TABLE hits (day TEXT NOT NULL, kind TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, kind))");
        const env = { pandion_counts: shim(old), ASSETS: { fetch: async () => new Response('asset') } };
        const rows = sql => { const r = old.exec(sql); return r.length ? r[0].values : []; };
        q = await api(env);
        ok(q.res.status === 200 && q.j.since === null && q.j.min === 5 && q.j.kinds.page.total === 0,
           'before any place is counted /api/places answers with nothing yet (' + JSON.stringify({ since: q.j.since, total: q.j.kinds.page.total }) + ')');
        const send = async (kind, country, regionCode) => {
            const req = ping(kind, human, { country, regionCode });
            const res = await worker.fetch(req, env);
            return res.status;
        };
        await send('page:home', 'US', 'TX');
        ok(rows("SELECT name FROM sqlite_master WHERE name = 'places'").length === 1 &&
           JSON.stringify(rows('SELECT kind, country, region, n FROM places')) === '[["page","US","TX",1]]',
           'the first place creates its table and holds page, US, TX, 1');
        ok(JSON.stringify(rows("SELECT value FROM meta WHERE key = 'places_since'")) === JSON.stringify([[today]]) &&
           JSON.stringify(rows('SELECT kind, n FROM hits')) === '[["page:home",1]]',
           'and notes today as places_since, with the day count written as before');
        for (let i = 0; i < 6; i++) await send('page:docs', 'US', 'TX');
        await send('page:home', 'US', 'WY'); await send('page:home', 'US', 'WY');
        await send('page:home', 'US', null);
        for (let i = 0; i < 5; i++) await send('page:home', 'CA', 'QC');
        await send('page:home', 'IS', null);
        for (let i = 0; i < 5; i++) await send('launch-day', 'GB', 'ENG');
        await send('launch', 'US', 'TX');
        q = await api(env);
        const pg = q.j.kinds.page;
        ok(q.res.status === 200 && q.res.headers.get('cache-control') === 'public, max-age=300' && q.res.headers.get('access-control-allow-origin') === '*',
           '/api/places is cached five minutes and readable from anywhere, like /api/daily');
        ok(q.j.since === today && pg.total === 16, 'totals since today: 16 page readings (' + pg.total + ')');
        ok(JSON.stringify(pg.countries) === '[["US",10],["CA",5]]' && JSON.stringify(pg.otherCountries) === '{"places":1,"n":1}',
           'by country: the United States 10, Canada 5, and Iceland\'s one reading only as one other country (' + JSON.stringify(pg.countries) + ')');
        ok(JSON.stringify(pg.states) === '[["TX",7]]' && JSON.stringify(pg.otherStates) === '{"places":1,"n":2}' && pg.unknownState === 1,
           'by state: Texas 7, Wyoming\'s 2 only as other, 1 unknown (' + JSON.stringify(pg.states) + ')');
        ok(JSON.stringify(q.j.kinds['launch-day'].countries) === '[["GB",5]]' && q.j.kinds['launch-day'].states.length === 0,
           'launch-day: Britain 5, its region (ENG) not kept');
        ok(JSON.stringify(rows("SELECT country, region FROM places WHERE kind = 'launch-day'")) === '[["GB",""]]' &&
           rows("SELECT COUNT(*) FROM places WHERE kind NOT IN ('page','launch-day','card','bsky')")[0][0] === 0,
           'the table holds two-letter countries and US states only, for the four kinds only');
        const bodyText = JSON.stringify(q.j);
        const small = [];
        for (const k of Object.keys(q.j.kinds)) for (const list of [q.j.kinds[k].countries, q.j.kinds[k].states]) for (const [c, n] of list) if (n < 5) small.push(k + ':' + c);
        ok(small.length === 0 && !/"IS"|"WY"/.test(bodyText), 'no place under 5 is named anywhere in the reply (Iceland and Wyoming never appear)');
        // A database set up in one step from schema.sql has the table already.
        const fresh = new SQL.Database();
        fresh.exec(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'schema.sql'), 'utf8'));
        const env2 = { pandion_counts: shim(fresh), ASSETS: { fetch: async () => new Response('asset') } };
        const fr = sql => { const r = fresh.exec(sql); return r.length ? r[0].values : []; };
        ok(fr("SELECT name FROM sqlite_master WHERE name = 'places'").length === 1 && fr("SELECT COUNT(*) FROM meta")[0][0] === 0,
           'schema.sql sets up the places table with nothing in meta yet');
        await worker.fetch(ping('launch-day', human, { country: 'US', regionCode: 'MD' }), env2);
        ok(JSON.stringify(fr("SELECT value FROM meta WHERE key = 'places_since'")) === JSON.stringify([[today]]) &&
           JSON.stringify(fr('SELECT kind, country, region, n FROM places')) === '[["launch-day","US","MD",1]]',
           'a database set up from schema.sql notes places_since on its first place too');
    }
}
{
    // 14. The routing list. With not_found_handling set (and a compatibility
    // date of 2025-04-01 or later) Cloudflare answers a NAVIGATION to an
    // address that is not a file with the 404 page and never runs the
    // Worker; a phone opening the card code is a navigation. Nothing here
    // can exercise Cloudflare's router, so this pins the configuration.
    const fsm = await import('node:fs');
    const raw = fsm.readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
    const conf = JSON.parse(raw.split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n'));
    const first = (conf.assets && conf.assets.run_worker_first) || [];
    const covered = p => Array.isArray(first) && first.some(pat => pat.endsWith('/*') ? p.startsWith(pat.slice(0, -1)) : p === pat);
    const need = ['/card', '/card/', '/bsky', '/bsky/', '/api/hit/page:home', '/api/counts', '/api/daily', '/api/places'];
    ok(conf.assets && conf.assets.not_found_handling && need.every(covered),
       'wrangler.jsonc runs the Worker first for every address it answers (' + JSON.stringify(first) + ')');
}
// 15
{
    const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
    const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36';
    const SCANNER = ANDROID.replace('Pixel 8)', 'Pixel 8; wv)') + ' QRScanner/3.1';
    // Bluesky's link-preview service, which reads the page when the link
    // is pasted into a post (it is also a Cloudflare verified bot).
    const CARDYB = 'Mozilla/5.0 (compatible; Bluesky Cardyb/1.1; +mailto:support@bsky.app)';
    // A tap in the Bluesky app: its in-app browser opens the address with
    // nothing referring it, exactly as a phone opens a scanned code.
    const tap = { 'User-Agent': IPHONE, 'Sec-Fetch-Site': 'none', 'Sec-Fetch-Mode': 'navigate', 'Sec-Fetch-Dest': 'document', 'Sec-Fetch-User': '?1' };
    // A click on bsky.app in a desktop browser: a new tab, from another site.
    const click = { 'User-Agent': CHROME, 'Referer': 'https://bsky.app/', 'Sec-Fetch-Site': 'cross-site', 'Sec-Fetch-Mode': 'navigate', 'Sec-Fetch-Dest': 'document', 'Sec-Fetch-User': '?1' };
    const visit = (p, headers, { method, cf } = {}) => {
        const r = new Request('https://pandionplots.com' + p, { method: method || 'GET', headers });
        if (cf) Object.defineProperty(r, 'cf', { value: cf });
        return r;
    };
    const HOME = 'https://pandionplots.com/';
    let m = mockEnv();
    let res = await worker.fetch(visit('/bsky', tap), m.env);
    ok(res.status === 302 && res.headers.get('location') === HOME && (await res.text()) === '',
       'a tap on the Bluesky link goes straight on to the home page (' + res.status + ' to ' + res.headers.get('location') + ')');
    ok(/no-store/.test(res.headers.get('cache-control') || ''), 'and nothing may keep the redirect, so the next tap comes back to be counted');
    ok(m.bumps.length === 1 && m.bumps[0] === 'bsky', 'and it is counted once as bsky, not as card (' + JSON.stringify(m.bumps) + ')');
    m = mockEnv();
    await worker.fetch(visit('/bsky', click), m.env);
    await worker.fetch(visit('/bsky', Object.assign({}, tap, { 'User-Agent': ANDROID })), m.env);
    ok(m.bumps.length === 2 && m.bumps.every(k => k === 'bsky'),
       'a click on bsky.app in a browser and a tap on an Android phone count too (' + JSON.stringify(m.bumps) + ')');
    m = mockEnv();
    for (const p of ['/bsky/', '/BSKY', '/Bsky?ref=profile']) {
        res = await worker.fetch(visit(p, tap), m.env);
        if (res.status !== 302 || res.headers.get('location') !== HOME) ok(false, p + ' redirects home (' + res.status + ')');
    }
    ok(m.bumps.length === 3 && m.bumps.every(k => k === 'bsky'), '/bsky/, /BSKY and /Bsky?ref=... count and redirect the same (' + m.bumps.length + ' of 3)');
    m = mockEnv(); const waits = [];
    res = await worker.fetch(visit('/bsky', tap), m.env, { waitUntil: p => waits.push(p) });
    const countedBefore = m.bumps.length;
    await Promise.all(waits);
    ok(res.status === 302 && waits.length === 1 && m.bumps.length === 1 && m.bumps[0] === 'bsky',
       'the count rides waitUntil here too, so the redirect never waits on the database (' + countedBefore + ' then ' + m.bumps.length + ')');
    const notCounted = [
        ['Bluesky\'s link preview as it really asks (no Sec-Fetch headers)', visit('/bsky', { 'User-Agent': CARDYB, 'Accept': 'text/html' })],
        ['Bluesky\'s link preview even with browser headers', visit('/bsky', Object.assign({}, tap, { 'User-Agent': CARDYB }))],
        ['Bluesky\'s link preview flagged by Cloudflare under a browser name', visit('/bsky', tap, { cf: { verifiedBotCategory: 'Page Preview' } })],
        ['a browser that calls itself a scanner', visit('/bsky', Object.assign({}, tap, { 'User-Agent': SCANNER }))],
        ['a HEAD request', visit('/bsky', tap, { method: 'HEAD' })],
        ['a prefetch', visit('/bsky', Object.assign({}, click, { 'Sec-Purpose': 'prefetch' }))],
        ['a script fetching it', visit('/bsky', Object.assign({}, click, { 'Sec-Fetch-Mode': 'cors', 'Sec-Fetch-Dest': 'empty' }))],
        ['the address inside another page', visit('/bsky', Object.assign({}, click, { 'Sec-Fetch-Dest': 'iframe' }))],
        ['a click from this site\'s own pages', visit('/bsky', Object.assign({}, tap, { 'Sec-Fetch-Site': 'same-origin' }))],
        ['a phone too old to send Sec-Fetch headers', visit('/bsky', { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.6 Mobile/15E148 Safari/604.1' })],
        ['curl', visit('/bsky', { 'User-Agent': 'curl/8.4.0' })],
    ];
    let quiet = 0;
    for (const [name, req] of notCounted) {
        const mm = mockEnv();
        const r = await worker.fetch(req, mm.env);
        if (r.status === 302 && r.headers.get('location') === HOME && mm.bumps.length === 0) quiet++;
        else ok(false, name + ' should be redirected but not counted (' + r.status + ', ' + mm.bumps.length + ' counted)');
    }
    ok(quiet === notCounted.length, 'redirected home but not counted: ' + notCounted.map(x => x[0]).join(', ') + ' (' + quiet + ' of ' + notCounted.length + ')');
    m = mockEnv();
    await worker.fetch(visit('/card', Object.assign({}, tap, { 'User-Agent': SCANNER })), m.env);
    ok(m.bumps.length === 1 && m.bumps[0] === 'card', 'while the card still lets a QR app\'s browser that names itself a scanner through');
    m = mockEnv();
    await worker.fetch(ping('bsky', human), m.env);
    ok(m.bumps.length === 0 && !kindOk('bsky'), 'no page can ping the bsky count: only opening /bsky counts');
    res = await worker.fetch(visit('/bsky', tap), { ASSETS: { fetch: async () => new Response('asset') } });
    ok(res.status === 302 && res.headers.get('location') === HOME, 'without a database the Bluesky link still goes home');
    const refusing = { pandion_counts: { prepare: () => ({ bind: () => ({ run: async () => { throw new Error('D1_ERROR: daily quota'); } }) }) },
                       ASSETS: { fetch: async () => new Response('asset') } };
    res = await worker.fetch(visit('/bsky', tap), refusing);
    ok(res.status === 302 && res.headers.get('location') === HOME, 'and a database that refuses the write still sends the visitor home');
    let lookalike = 0;
    const paths = ['/bskyx', '/bsky/x', '/bsky.html', '/bluesky', '/x/bsky', '/api/bsky'];
    for (const p of paths) {
        const mm = mockEnv();
        const r = await worker.fetch(visit(p, tap), mm.env);
        if (r.status === 200 && (await r.text()) === 'asset' && mm.bumps.length === 0) lookalike++;
        else ok(false, p + ' should be the static site');
    }
    ok(lookalike === paths.length, 'look-alike paths are the static site, uncounted: ' + paths.join(', '));
    m = mockEnv();
    res = await worker.fetch(visit('/bsky', tap, { method: 'POST' }), m.env);
    ok(res.status === 200 && (await res.text()) === 'asset' && m.bumps.length === 0, 'a POST to /bsky is no visit: the static site answers it');
    const { env: envC } = mockEnv([{ kind: 'bsky', n: 9, since: '2026-11-16' }]);
    const cj = await (await worker.fetch(new Request('https://pandionplots.com/api/counts'), envC)).json();
    ok(cj.bsky && cj.bsky.count === 9 && cj.bsky.since === '2026-11-16', '/api/counts carries the bsky kind with its first day (' + JSON.stringify(cj.bsky) + ')');
    const { env: envD } = mockEnv([{ day: '2026-09-25', kind: 'launch', n: 3 }, { day: '2026-11-16', kind: 'bsky', n: 6 }, { day: '2026-11-18', kind: 'bsky', n: 2 }]);
    const dj = await (await worker.fetch(new Request('https://pandionplots.com/api/daily'), envD)).json();
    ok(dj.hitsSinceOf.bsky === '2026-11-16' && JSON.stringify(dj.hits.bsky) === '[["2026-11-16",6],["2026-11-18",2]]',
       '/api/daily lists the visits day by day from their own first day (' + JSON.stringify(dj.hits.bsky) + ')');
}
if (fails) { console.log('COUNTER WORKER: ' + fails + ' failure(s)'); process.exit(1); }
console.log('COUNTER WORKER: ALL GREEN');
