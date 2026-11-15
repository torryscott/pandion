// Pandion Plots usage counters (Sep 2026). See worker/README.md.
//
// The site is static files served from ./website. This Worker answers only
// the paths that are not static files: two counter endpoints. Everything
// else falls through to the static assets exactly as before.
//
//   POST /api/hit/<kind>   one empty ping; kind is launch, launch-day or
//                          portable, or one of the site pings (Nov 2026):
//                          page:<id> when a page of the site is read,
//                          time:<id>:<band> once per page, how long it
//                          stayed in front, and tour:<id>:start|done for
//                          the Learn tours (see kindOk). No body, no
//                          cookie, no identifier is read or stored.
//                          Same-site requests from what looks like a
//                          person's browser only (crawlers, HTTP libraries
//                          and Cloudflare's verified bots are dropped; see
//                          isCountable).
//   GET  /api/counts       {"launch": {"count": n, "since": "YYYY-MM-DD"},
//                          ...} for the footer line and the usage table.
//   GET  /api/daily        the same counts day by day, plus the daily
//                          history of GitHub downloads, for the charts on
//                          the usage page (Oct 2026).
//   GET  /card             where the QR code on the printed cards points
//                          (Nov 2026): one more scan on the "card" count,
//                          then straight on to the home page. See
//                          isScanCountable.
//   GET  /bsky             the link shared on Bluesky (Nov 2026): one more
//                          visit on the "bsky" count, then straight on to
//                          the home page, exactly like /card. See LINKS.
//   GET  /api/places       where four of the counts came from (Nov 2026):
//                          page readings, days the browser app was opened,
//                          card scans and Bluesky link visits, by country and
//                          by US state, as totals since counting by place
//                          began. Any place under PLACE_MIN is folded into
//                          "other" here, so no smaller count for a single
//                          place leaves the Worker. See placeSummary.
//
// And one scheduled job (wrangler.jsonc "triggers"): every hour it reads
// GitHub's running download totals for the installers and the jamovi
// modules and records how much each grew since the last check, because
// GitHub keeps only the running total. See snapshotDownloads below.
//
// Storage is a D1 table of (day, kind, n): whole-day integers and nothing
// else, and beside it places(kind, country, region, n): running totals by
// country, and by state within the United States, with no day at all.
// Without the DB binding (before the one-time setup in the README)
// pings are dropped and /api/counts answers 503, and the pages hide their
// counters; nothing else on the site changes.

const KINDS = new Set(["launch", "launch-day", "portable"]);
// The site pings (Nov 2026, Torry: where do visitors spend their time).
// website/assets/site-nav.js derives the page id from its own pathname
// (gallery.html -> gallery, / -> home, /docs/ -> docs) and the tour id
// from the film frame it watches, so only the SHAPE is checked here; the
// usage page shows the rows it has labels for and nothing else. The time
// bands are coarse on purpose: under 10 seconds, under a minute, under
// five minutes, five minutes or more.
const PAGE_ID = "[a-z0-9-]{1,40}";
const SITE_KIND = new RegExp("^(?:page:" + PAGE_ID +
  "|time:" + PAGE_ID + ":(?:lt10|lt60|lt300|ge300)" +
  "|tour:[a-z-]{1,30}:(?:start|done))$");
export function kindOk(kind) { return KINDS.has(kind) || SITE_KIND.test(kind); }
const SITE = /(^|\.)pandionplots\.com$/i;
const LOCAL = /^(localhost|127\.0\.0\.1)$/i;

function sameSite(req) {
  // A browser sends Origin on every POST (sendBeacon included); Referer is
  // the fallback for the rare agent that omits it. Local development counts
  // too (wrangler dev), the public site never sees those hostnames.
  const ref = req.headers.get("Origin") || req.headers.get("Referer") || "";
  if (!ref) return false;
  try {
    const h = new URL(ref).hostname;
    return SITE.test(h) || LOCAL.test(h);
  } catch (e) { return false; }
}

// Crawlers and scripts announce themselves in the User-Agent; this is the
// well-behaved majority (search engines, link previewers, AI crawlers,
// monitors, HTTP libraries). A scraper pretending to be Chrome gets past
// it, as it gets past every counter.
const BOT_UA = /bot|crawl|spider|slurp|scan|monitor|headless|lighthouse|pagespeed|python-requests|python-urllib|curl\/|wget\/|httpclient|java\/|go-http-client|libwww|okhttp|axios\/|node-fetch|undici|phantomjs|facebookexternalhit|embedly|whatsapp|telegrambot|skypeuripreview|discordbot|cardyb|pinterest|linkedinbot|twitterbot|applebot|gptbot|claudebot|anthropic|ccbot|bytespider|petalbot|semrush|ahrefs|mj12|yandex|baidu|duckduck|bingpreview|ia_archiver|archive\.org|feedfetcher|validator|uptime|pingdom|datadog|newrelic|siteimprove/i;

// Would a person's browser have sent this? Three tests, each free:
//   1. the User-Agent does not name a crawler or an HTTP library;
//   2. the Sec-Fetch headers, when the browser sends them (every current
//      browser does), say a same-origin page made the request. Absent
//      headers pass: Safari before 16.4 sent none, and the Origin check
//      in sameSite still applies;
//   3. Cloudflare does not flag the request as a verified bot.
function isCountable(req) {
  const ua = req.headers.get("User-Agent") || "";
  if (!ua || BOT_UA.test(ua)) return false;
  const site = req.headers.get("Sec-Fetch-Site");
  if (site && site !== "same-origin") return false;
  const mode = req.headers.get("Sec-Fetch-Mode");
  if (mode && mode !== "no-cors" && mode !== "cors" && mode !== "same-origin") return false;
  const cf = req.cf || {};
  if (cf.verifiedBotCategory) return false;
  if (cf.botManagement && cf.botManagement.verifiedBot) return false;
  return true;
}

// The counted links (Nov 2026). Each is an address that adds one to its
// own count and redirects to the home page at once, so the visitor lands
// where the link promised:
//   /card   the QR code on the printed handout cards (Torry: how many
//           people scan them?)
//   /bsky   the link shared on Bluesky (Nov 15 2026, Torry: a custom
//           counter for the Bluesky app)
// Neither kind is in KINDS: no page can ping it, only opening the address
// counts. The table itself is LINKS, below isScanCountable.

// Was this a person opening the address? A scan is a phone handing the
// address to its browser, and a tap on the Bluesky link is the Bluesky app
// (or a browser on bsky.app) doing the same; neither is a page sending a
// ping, so the test differs from isCountable. There is no Origin to check
// (nothing on this site referred it), so the Sec-Fetch headers are required
// rather than optional: every current browser sends them on a page load,
// and scripts, crawlers, link-preview fetchers and address-guessing tools
// send none. The price is that a phone too old to send them (Safari before
// 16.4) is redirected but not counted. Not counted either, though each
// still gets the redirect: crawlers and link previews (the User-Agent list
// the link names; the card's leaves out the word "scan", which a QR app's
// own browser may carry), a HEAD or any other method but GET, a browser
// loading the address ahead of time in case it is opened (prefetch,
// prerender), the address loaded inside another page or by a script, a
// click from this site's own pages, and Cloudflare's verified bots.
const SCAN_BOT_UA = new RegExp(BOT_UA.source.replace("|scan|", "|"), "i");
function isScanCountable(req, bots) {
  if (req.method !== "GET") return false;
  if (req.headers.get("Sec-Fetch-Mode") !== "navigate") return false;
  if (req.headers.get("Sec-Fetch-Dest") !== "document") return false;
  const site = req.headers.get("Sec-Fetch-Site");
  if (site === "same-origin" || site === "same-site") return false;
  const ua = req.headers.get("User-Agent") || "";
  if (!ua || (bots || SCAN_BOT_UA).test(ua)) return false;
  const purpose = [req.headers.get("Sec-Purpose"), req.headers.get("Purpose"),
    req.headers.get("X-Purpose"), req.headers.get("X-Moz")].join(" ");
  if (/prefetch|prerender|preview/i.test(purpose)) return false;
  const cf = req.cf || {};
  if (cf.verifiedBotCategory) return false;
  if (cf.botManagement && cf.botManagement.verifiedBot) return false;
  return true;
}

// Each counted link: its address (with or without a trailing slash, any
// letter case, any query string), the kind it counts, and the User-Agent
// list it is judged by. The Bluesky link keeps the full list: nothing that
// opens it should call itself a scanner. Bluesky's own link-preview fetcher
// (Cardyb), which reads the page when the link is pasted into a post, is
// on that list, sends no Sec-Fetch headers and is a Cloudflare verified
// bot, so a post's preview card never counts as a visit. A new link needs
// a row here and its two paths in wrangler.jsonc's run_worker_first.
const LINKS = [
  { path: /^\/card\/?$/i, kind: "card", bots: SCAN_BOT_UA },
  { path: /^\/bsky\/?$/i, kind: "bsky", bots: BOT_UA },
];

// The D1 binding as wrangler.jsonc names it (pandion_counts; DB is
// accepted too, the name the README first suggested).
function db(env) { return env.pandion_counts || env.DB || null; }

async function bump(env, kind) {
  await db(env).prepare(
    "INSERT INTO hits (day, kind, n) VALUES (date('now'), ?, 1) " +
    "ON CONFLICT(day, kind) DO UPDATE SET n = n + 1"
  ).bind(kind).run();
}

// ---- Where the counts come from (Nov 2026, Torry: a map of where visitors are)
// Cloudflare's network labels every request with the country it came from
// and, on every plan, the first-level region inside it (the state, in the
// United States), worked out from the network address before the request
// reaches this Worker. The ping itself still carries nothing. Four counts
// also add one to a running total for their place: every page reading (all
// page:<id> kinds together, as "page"), launch-day (a browser opening the app,
// once a day), card scans and visits through the Bluesky link (bsky, Nov 2026:
// counted exactly like the card scans, through the same LINKS handler). What
// is kept is the two-letter country code,
// plus the two-letter state code for the United States only; never the
// address, a city, or any region outside the United States, and no day: the
// totals run from places_since (in meta), the day the first place was counted.
const PLACE_MIN = 5;
const PLACE_KINDS = ["page", "launch-day", "card", "bsky"];
function placeKindOf(kind) {
  if (/^page:/.test(kind)) return "page";
  return kind === "launch-day" || kind === "card" || kind === "bsky" ? kind : null;
}
// Cloudflare says XX when it does not know the country and T1 for Tor; both
// are kept as unknown (""), and so is anything that is not two capitals.
function placeOf(req) {
  const cf = req.cf || {};
  const c = typeof cf.country === "string" && /^[A-Z]{2}$/.test(cf.country) &&
    cf.country !== "XX" && cf.country !== "T1" ? cf.country : "";
  const r = c === "US" && typeof cf.regionCode === "string" && /^[A-Z]{2}$/.test(cf.regionCode)
    ? cf.regionCode : "";
  return { country: c, region: r };
}
const PLACE_TABLES = [
  "CREATE TABLE IF NOT EXISTS places (kind TEXT NOT NULL, country TEXT NOT NULL, region TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (kind, country, region))",
  "CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)",
];
// One more for the place a counted ping or scan came from. The table is
// created by the first place ever counted (no manual migration), and every
// write notes places_since if it is not there yet, so a database set up from
// schema.sql gets its first day too. A failure here never touches the count
// itself: the caller has already written that.
async function bumpPlace(env, kind, req) {
  const pk = placeKindOf(kind);
  const d = db(env);
  if (!pk || !d) return;
  const p = placeOf(req);
  const write = () => d.batch([
    d.prepare(
      "INSERT INTO places (kind, country, region, n) VALUES (?, ?, ?, 1) " +
      "ON CONFLICT(kind, country, region) DO UPDATE SET n = n + 1"
    ).bind(pk, p.country, p.region),
    d.prepare("INSERT OR IGNORE INTO meta (key, value) VALUES ('places_since', date('now'))"),
  ]);
  try { await write(); }
  catch (e) {
    if (!/no such table/i.test(String((e && e.message) || e))) throw e;
    await d.batch(PLACE_TABLES.map(sql => d.prepare(sql)));
    await write();
  }
}

// What GET /api/places hands out, from the places rows: per kind, the total,
// the countries with PLACE_MIN or more (most first), the rest as one
// "other" (how many places, how many counts), and the counts whose country
// was not known; then the same for the states, but only when the United
// States itself has PLACE_MIN or more (otherwise its state breakdown would
// give away a count the country list folds into "other").
function placeSummary(rows) {
  const out = {};
  const blank = () => ({ total: 0, countries: [], otherCountries: { places: 0, n: 0 }, unknownCountry: 0,
    states: [], otherStates: { places: 0, n: 0 }, unknownState: 0 });
  for (const k of PLACE_KINDS) out[k] = blank();
  const byCountry = {}, byState = {};
  for (const r of rows || []) {
    const k = r && r.kind;
    if (!out[k]) continue;
    const n = Math.floor(Number(r.n) || 0);
    if (n <= 0) continue;
    const c = typeof r.country === "string" ? r.country : "";
    out[k].total += n;
    (byCountry[k] = byCountry[k] || {})[c] = (byCountry[k][c] || 0) + n;
    if (c === "US") {
      const st = typeof r.region === "string" ? r.region : "";
      (byState[k] = byState[k] || {})[st] = (byState[k][st] || 0) + n;
    }
  }
  const fold = (map, o, listKey, otherKey, unknownKey) => {
    const list = [];
    for (const code of Object.keys(map || {})) {
      const n = map[code];
      if (code === "") o[unknownKey] += n;
      else if (n >= PLACE_MIN) list.push([code, n]);
      else { o[otherKey].places += 1; o[otherKey].n += n; }
    }
    list.sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
    o[listKey] = list;
  };
  for (const k of PLACE_KINDS) {
    const o = out[k];
    fold(byCountry[k], o, "countries", "otherCountries", "unknownCountry");
    const us = (byCountry[k] || {}).US || 0;
    if (us >= PLACE_MIN) fold(byState[k], o, "states", "otherStates", "unknownState");
  }
  return out;
}

const NO_STORE = { "Cache-Control": "no-store" };

// ---- GitHub download history (Oct 2026) -----------------------------------
// GitHub reports one running total per release file and nothing about when
// the downloads happened. So every hour the Worker reads the totals,
// compares each with the last total it saw, and adds the increase to
// today's row in `downloads`. The first check only notes the totals (the
// baseline): the history starts that day, and the usage table's all-time
// counts keep coming from GitHub directly.
//
// Three tables, created here on the first run so no manual migration is
// needed (worker/schema.sql lists them too):
//   downloads(day, asset, n)              the daily increases, by file name
//   download_totals(release, asset, total) the last total seen per file
//   meta(key, value)                      downloads_since (the baseline day),
//                                         downloads_checked, downloads_etag,
//                                         downloads_last_run (what the last
//                                         check did, failures included)
const GH_RELEASES = "https://api.github.com/repos/torryscott/pandion/releases?per_page=100";
// Installers and jamovi modules only. Update feeds (.yml), differential
// update files (.blockmap) and the macOS auto-update archive (.zip) are
// fetched by the apps themselves, not by people, and the page never shows
// them. A new installer type needs its extension added here.
const GH_FILE = /\.(dmg|exe|jmo)$/i;
const DOWNLOAD_TABLES = [
  "CREATE TABLE IF NOT EXISTS downloads (day TEXT NOT NULL, asset TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, asset))",
  "CREATE TABLE IF NOT EXISTS download_totals (release TEXT NOT NULL, asset TEXT NOT NULL, total INTEGER NOT NULL, PRIMARY KEY (release, asset))",
  "CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)",
];

function utcDay(ms) { return new Date(ms).toISOString().slice(0, 10); }

// [{release, asset, total}] for every installer or module file on a
// published release.
function totalsFromReleases(releases) {
  const out = [];
  for (const rel of Array.isArray(releases) ? releases : []) {
    if (!rel || rel.draft) continue;
    const tag = String(rel.tag_name || rel.id || "");
    if (!tag) continue;
    for (const a of rel.assets || []) {
      const name = String((a && a.name) || "");
      if (!GH_FILE.test(name)) continue;
      const total = Number(a.download_count);
      if (!Number.isFinite(total) || total < 0) continue;
      out.push({ release: tag, asset: name, total: Math.floor(total) });
    }
  }
  return out;
}

// How much each file name grew since the totals last seen, and which
// totals changed. A file seen for the first time (a new release) counts
// from zero: it did not exist at the last check. GitHub's count only
// grows unless a file is deleted and uploaded again, which starts it from
// zero, so a total that went down means everything it shows now is new.
function downloadIncrements(previous, current) {
  const prev = new Map((previous || []).map(r => [r.release + "\u001f" + r.asset, Number(r.total) || 0]));
  const increments = {};
  const changed = [];
  for (const c of current) {
    const key = c.release + "\u001f" + c.asset;
    const seen = prev.has(key);
    const before = seen ? prev.get(key) : 0;
    const delta = c.total >= before ? c.total - before : c.total;
    if (delta > 0) increments[c.asset] = (increments[c.asset] || 0) + delta;
    if (!seen || before !== c.total) changed.push(c);
  }
  return { increments, changed };
}

// One hourly check. Returns what happened, for the log and the tests;
// never throws for an outside failure (GitHub down or rate-limited: the
// next hour picks up everything, attributed to that hour's day).
async function snapshotDownloads(env, scheduledTime, fetchImpl) {
  const d = db(env);
  if (!d) return { status: "no-database" };
  const now = Number(scheduledTime) || Date.now();
  const day = utcDay(now);
  const stamp = new Date(now).toISOString();
  await d.batch(DOWNLOAD_TABLES.map(sql => d.prepare(sql)));
  const meta = {};
  for (const r of ((await d.prepare("SELECT key, value FROM meta").all()).results || [])) meta[r.key] = r.value;
  const setMeta = (key, value) => d.prepare(
    "INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  ).bind(key, value);
  // Every run leaves a note of what it did, failures included, and
  // /api/daily shows it: a check that GitHub refused writes nothing else,
  // so without the note "refused", "failed" and "never ran" look the same
  // from outside (the first deploy's first hour, Oct 2026).
  let rate = null;
  const lastRun = (status, extra) => setMeta("downloads_last_run",
    JSON.stringify(Object.assign({ at: stamp, status }, rate || {}, extra || {})));

  // GitHub asks every API client to name itself. A conditional request
  // that comes back 304 (nothing changed) does not use up the rate limit,
  // and a GITHUB_TOKEN secret, if one is ever set, raises that limit.
  const headers = {
    "User-Agent": "pandionplots.com download history",
    "Accept": "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (meta.downloads_etag) headers["If-None-Match"] = meta.downloads_etag;
  if (env.GITHUB_TOKEN) headers["Authorization"] = "Bearer " + env.GITHUB_TOKEN;
  let res;
  try { res = await (fetchImpl || fetch)(GH_RELEASES, { headers }); }
  catch (e) {
    await lastRun("github-unreachable").run();
    return { status: "github-unreachable" };
  }
  // GitHub's own account of the allowance this request drew on: the first
  // thing to look at when checks keep being refused.
  const remaining = res.headers.get("X-RateLimit-Remaining");
  if (remaining !== null) {
    rate = { remaining: Number(remaining), limit: Number(res.headers.get("X-RateLimit-Limit")) };
    const reset = Number(res.headers.get("X-RateLimit-Reset"));
    if (reset) rate.reset = new Date(reset * 1000).toISOString();
  }
  if (res.status === 304) {
    await d.batch([setMeta("downloads_checked", stamp), lastRun("unchanged")]);
    return { status: "unchanged" };
  }
  if (!res.ok) {
    const status = "github-" + res.status;
    await lastRun(status, { authenticated: !!env.GITHUB_TOKEN }).run();
    return { status };
  }
  let releases;
  try { releases = await res.json(); } catch (e) { releases = null; }
  if (!Array.isArray(releases)) {
    await lastRun("github-bad-json").run();
    return { status: "github-bad-json" };
  }

  const current = totalsFromReleases(releases);
  const upsertTotal = c => d.prepare(
    "INSERT INTO download_totals (release, asset, total) VALUES (?, ?, ?) " +
    "ON CONFLICT(release, asset) DO UPDATE SET total = excluded.total"
  ).bind(c.release, c.asset, c.total);
  const tail = [setMeta("downloads_checked", stamp)];
  const etag = res.headers.get("ETag");
  if (etag) tail.push(setMeta("downloads_etag", etag));

  // A batch is one transaction: the new totals and the increases they
  // imply are written together or not at all, so nothing is counted twice.
  if (!meta.downloads_since) {
    await d.batch(current.map(upsertTotal).concat([setMeta("downloads_since", day)], tail,
      [lastRun("baseline", { files: current.length })]));
    return { status: "baseline", files: current.length };
  }
  const previous = (await d.prepare("SELECT release, asset, total FROM download_totals").all()).results || [];
  const { increments, changed } = downloadIncrements(previous, current);
  const writes = changed.map(upsertTotal);
  let added = 0;
  for (const asset of Object.keys(increments)) {
    added += increments[asset];
    writes.push(d.prepare(
      "INSERT INTO downloads (day, asset, n) VALUES (?, ?, ?) " +
      "ON CONFLICT(day, asset) DO UPDATE SET n = n + excluded.n"
    ).bind(day, asset, increments[asset]));
  }
  await d.batch(writes.concat(tail, [lastRun("recorded", { downloads: added })]));
  return { status: "recorded", downloads: added };
}

export { sameSite, isCountable, isScanCountable, totalsFromReleases, downloadIncrements, snapshotDownloads,
  placeOf, placeKindOf, placeSummary, PLACE_MIN };

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);

    const link = LINKS.find(l => l.path.test(url.pathname));
    if (link && (req.method === "GET" || req.method === "HEAD")) {
      if (db(env) && isScanCountable(req, link.bots)) {
        // The count is written after the redirect has gone out, so the
        // visitor never waits on the database; a failed write is an
        // undercount, never an error page.
        const write = bump(env, link.kind).catch(() => {})
          .then(() => bumpPlace(env, link.kind, req)).catch(() => {});
        if (ctx && ctx.waitUntil) ctx.waitUntil(write); else await write;
      }
      // A temporary redirect that nothing may keep: a browser that kept
      // it would skip the count the next time the link is opened.
      return new Response(null, { status: 302, headers: Object.assign({ "Location": new URL("/", url).href }, NO_STORE) });
    }

    if (url.pathname.startsWith("/api/hit/")) {
      if (req.method !== "POST") return new Response(null, { status: 405, headers: NO_STORE });
      const kind = url.pathname.slice("/api/hit/".length);
      if (db(env) && kindOk(kind) && sameSite(req) && isCountable(req)) {
        try { await bump(env, kind); } catch (e) { /* a full day quota or a hiccup: an undercount, never an error to the visitor */ }
        if (placeKindOf(kind)) {
          const where = bumpPlace(env, kind, req).catch(() => {});
          if (ctx && ctx.waitUntil) ctx.waitUntil(where); else await where;
        }
      }
      return new Response(null, { status: 204, headers: NO_STORE });
    }

    if (url.pathname === "/api/counts") {
      const cors = { "Access-Control-Allow-Origin": "*" };
      if (!db(env)) {
        return Response.json({ error: "counter database not configured" },
          { status: 503, headers: Object.assign({}, cors, NO_STORE) });
      }
      let results = [];
      try {
        results = (await db(env).prepare(
          "SELECT kind, SUM(n) AS n, MIN(day) AS since FROM hits GROUP BY kind"
        ).all()).results || [];
      } catch (e) {
        return Response.json({ error: "counter database unavailable" },
          { status: 503, headers: Object.assign({}, cors, NO_STORE) });
      }
      const out = { updated: new Date().toISOString() };
      for (const r of results) out[r.kind] = { count: Number(r.n) || 0, since: r.since };
      return Response.json(out, { headers: Object.assign({ "Cache-Control": "public, max-age=60" }, cors) });
    }

    if (url.pathname === "/api/daily") {
      const cors = { "Access-Control-Allow-Origin": "*" };
      const d = db(env);
      if (!d) {
        return Response.json({ error: "counter database not configured" },
          { status: 503, headers: Object.assign({}, cors, NO_STORE) });
      }
      let hitRows;
      try {
        hitRows = (await d.prepare("SELECT day, kind, n FROM hits ORDER BY day, kind").all()).results || [];
      } catch (e) {
        return Response.json({ error: "counter database unavailable" },
          { status: 503, headers: Object.assign({}, cors, NO_STORE) });
      }
      // The download tables appear with the first hourly check; until then
      // there is simply no download history yet.
      let dlRows = [], dlMeta = [];
      try {
        dlRows = (await d.prepare("SELECT day, asset, n FROM downloads ORDER BY day, asset").all()).results || [];
        dlMeta = (await d.prepare(
          "SELECT key, value FROM meta WHERE key IN ('downloads_since', 'downloads_checked', 'downloads_last_run')"
        ).all()).results || [];
      } catch (e) { dlRows = []; dlMeta = []; }
      const meta = {};
      for (const r of dlMeta) meta[r.key] = r.value;
      const hits = {}, downloads = {}, sinceOf = {};
      for (const r of hitRows) {
        (hits[r.kind] = hits[r.kind] || []).push([r.day, Number(r.n) || 0]);
        // Rows come ordered by day, so the first row of a kind is its
        // first day. The site pings began later than the launch counters,
        // and a page's chart zero-filled from the launch counters' first
        // day would show weeks of nothing before counting began.
        if (!sinceOf[r.kind]) sinceOf[r.kind] = r.day;
      }
      for (const r of dlRows) (downloads[r.asset] = downloads[r.asset] || []).push([r.day, Number(r.n) || 0]);
      return Response.json({
        updated: new Date().toISOString(),
        // Every counter started together, so the first day of any of them
        // is when counting began; a kind with no row on a day had zero.
        hitsSince: hitRows.length ? hitRows[0].day : null,
        hitsSinceOf: sinceOf,
        hits,
        downloadsSince: meta.downloads_since || null,
        downloadsChecked: meta.downloads_checked || null,
        downloadsLastRun: (() => { try { return JSON.parse(meta.downloads_last_run); } catch (e) { return null; } })(),
        downloads,
      }, { headers: Object.assign({ "Cache-Control": "public, max-age=300" }, cors) });
    }

    if (url.pathname === "/api/places") {
      const cors = { "Access-Control-Allow-Origin": "*" };
      const d = db(env);
      if (!d) {
        return Response.json({ error: "counter database not configured" },
          { status: 503, headers: Object.assign({}, cors, NO_STORE) });
      }
      let rows = [], since = null;
      try {
        rows = (await d.prepare("SELECT kind, country, region, n FROM places").all()).results || [];
        const m = (await d.prepare("SELECT value FROM meta WHERE key = 'places_since'").all()).results || [];
        since = m.length ? m[0].value : null;
      } catch (e) {
        // Before the first place is counted there is no table: nothing yet.
        if (!/no such table/i.test(String((e && e.message) || e))) {
          return Response.json({ error: "counter database unavailable" },
            { status: 503, headers: Object.assign({}, cors, NO_STORE) });
        }
        rows = [];
        since = null;
      }
      return Response.json({
        updated: new Date().toISOString(),
        since,
        min: PLACE_MIN,
        kinds: placeSummary(rows),
      }, { headers: Object.assign({ "Cache-Control": "public, max-age=300" }, cors) });
    }

    // Everything else is the static site, with its own 404 page.
    return env.ASSETS.fetch(req);
  },

  // The hourly GitHub check (wrangler.jsonc "triggers"). The log line is
  // what shows under the Worker's logs in the Cloudflare dashboard.
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(snapshotDownloads(env, controller.scheduledTime)
      .then(r => console.log("download history:", JSON.stringify(r)))
      .catch(e => console.log("download history failed:", String(e))));
  }
};
