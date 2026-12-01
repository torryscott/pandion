# Usage counters (Sep 2026)

What pandionplots.com counts, and the one-time setup that turns the
counters on. Read this before touching `worker/` or `wrangler.jsonc`.

## What is counted

| Item | Counted by | How |
| --- | --- | --- |
| Browser app launches at pandionplots.com/app | this Worker | the hosted app sends one empty `POST /api/hit/launch` when it boots, plus `launch-day` once per browser per calendar day |
| Portable HTML file downloads from the site | this Worker | the "Download HTML app" buttons send `POST /api/hit/portable` on click |
| Desktop installers and every jamovi .jmo | GitHub | `download_count` per release asset, read by the usage page straight from the public Releases API |
| Their daily history (Oct 2026) | this Worker, hourly | the scheduled job reads those same public totals every hour and stores how much each grew; see "Daily history" below |
| jamovi library installs | nobody | jamovi serves those; the module is not listed there yet |
| Which pages of the site are read (Nov 2026) | this Worker | every page that loads `assets/site-nav.js` sends `POST /api/hit/page:<id>` when it loads (`gallery.html` is `page:gallery`, the home page `page:home`, the guide `page:docs`) |
| How long a page stayed in front | this Worker | once per page, when it first goes into the background or away: `time:<id>:<band>`, the band being under 10 seconds, under a minute, under five minutes, or five minutes or more; nothing finer |
| The Learn tours started and finished | this Worker | `tour:<id>:start` the first time a film's play button turns to Pause, `tour:<id>:done` the first time it turns to Replay (three-rules, data, charts, notebook, layouts); once each per page view |
| Scans of the QR code on the printed cards (Nov 2026) | this Worker | the code opens `pandionplots.com/card`; the Worker adds one to `card` and redirects to the home page; see "Printed cards" below |
| Visits through the link shared on Bluesky (Nov 2026) | this Worker | the link is `pandionplots.com/bsky`; the Worker adds one to `bsky` and redirects to the home page; see "Bluesky link" below |
| Where page readings, app openings, card scans and Bluesky link visits came from (Nov 2026) | this Worker | the country, and the state within the United States, that Cloudflare's network gives every request, kept as running totals; see "Where the counts come from" below |

The app pings only when `psUpdateHosted()` is true (hostname is
pandionplots.com) and `navigator.webdriver` is false; the site pings
(`website/assets/site-nav.js`) use the same two gates, so the local build,
a file:// copy and every headless run send nothing. The desktop app,
the portable file, every file:// probe and every headless run send
nothing, by construction. A ping carries no body, no cookie and no
identifier; the Worker stores `(day, kind, count)` and nothing else.

Bots are kept out of the launch count three ways (Sep 25 2026, Torry's
ask): the Worker drops a ping whose User-Agent names a crawler or an HTTP
library, whose Sec-Fetch headers say another site made it, or which
Cloudflare flags as a verified bot (`isCountable` in worker/index.js;
`worker/verify-worker.mjs` pins the rules and build.sh runs it). A
scraper impersonating a browser still gets through, as everywhere.
GitHub's download counts cannot be filtered; the table says so.

The footer line on the home page fetches `GET /api/counts` after the
page loads and stays hidden when it fails, so the site never depends on
the counter. The usage page (a dashboard since Nov 2026) fetches
`GET /api/daily` for its tiles and its chart; a failure there
leaves dashes and says so in a status line and in the chart, and nothing
else on the site changes.

## Daily history (Oct 2026)

`GET /api/daily` answers the same counts day by day:

    {"hitsSince": "2026-09-25",
     "hits": {"launch": [["2026-09-25", 12], ...], "launch-day": [...], "portable": [...]},
     "downloadsSince": "2026-10-01", "downloadsChecked": "2026-10-01T14:59:00.000Z",
     "downloads": {"Pandion-Plots-macOS.dmg": [["2026-10-02", 3], ...], ...}}

A day with no row had zero. `hitsSinceOf` (Nov 2026) gives each kind its
own first day, because the site pings began weeks after the launch
counters: the usage page zero-fills a count from its own kind's first day
(falling back to `hitsSince`) and bins by day, week (Monday start) or
month, all in UTC days.

GitHub keeps only a running total per file, so the Worker's scheduled job
(`wrangler.jsonc` "triggers", minute 59 of every hour; `snapshotDownloads`
in index.js) reads the releases, compares each installer and .jmo total
with the last one it saw (`download_totals`), and adds the growth to
today's row in `downloads`. The first run only records the totals; the
history starts that day (`meta.downloads_since`). A new release's files
count from zero; a file that was deleted and uploaded again counts from
its new total; a failed or rate-limited check changes nothing and the
next hour catches up. Update feeds, .blockmap files and the macOS update
.zip are skipped (apps fetch those, not people).

No migration is needed: the job creates its three tables on its first
run (they are in `schema.sql` too, for a fresh database). The requests
are unauthenticated and conditional (`If-None-Match`), and an unchanged
answer does not use up GitHub's rate limit. If Cloudflare's shared
addresses ever hit that limit, a token raises it:
`npx wrangler secret put GITHUB_TOKEN` with a fine-grained token that has
read-only access to public repositories. The Worker sends it when present.

To see that the job is running: `curl -s https://pandionplots.com/api/daily`
shows `downloadsLastRun`, the note every check leaves (its time, what it
did, and GitHub's remaining allowance), and `downloadsChecked`, which
moves only when a check succeeds. A note reading `github-403` with
`remaining: 0` means GitHub is refusing Cloudflare's shared addresses:
set the `GITHUB_TOKEN` secret. No note at all, an hour after a deploy,
means the check never ran: look for the cron under the Worker's Settings,
Trigger events, in the Cloudflare dashboard. The Worker's logs also show
one `download history:` line per run. `worker/verify-worker.mjs` covers the arithmetic and, when sql.js is
installed beside playwright, the whole job on real SQLite.

## Printed cards (Nov 2026)

The handout cards carry a QR code for `https://pandionplots.com/card`
(Torry: how many people actually scan them?). `GET /card` (also `/card/`,
any letter case, any query string) adds one to the `card` kind and answers
`302` to the home page with `Cache-Control: no-store`, so a phone that
scans twice comes back and counts twice. The count is written through
`ctx.waitUntil` after the redirect goes out; without a database, or when
the write fails, the redirect still goes out and the scan is simply not
counted. `HEAD` gets the redirect uncounted; any other method, and every
look-alike path (`/cards`, `/card/aera`, `/card.html`), is the static site.

A phone opens the address as a page (a navigation), and with
`not_found_handling` set and a compatibility date of 2025-04-01 or later,
Cloudflare answers a navigation to an address that is not a file with the
404 page and never runs the Worker. So `wrangler.jsonc` lists `/card`,
`/card/` and `/api/*` under `assets.run_worker_first`, which runs the
Worker first for those paths however they are requested. Until Nov 7 2026
it did not: every real scan got the 404 page while curl, which sends no
Sec-Fetch headers and so is no navigation, got the redirect. A live check
has to send `Sec-Fetch-Mode: navigate` (with a bot User-Agent, so it is not
counted). Case 14 pins the list. The code itself is lowercase; a browser
opening another letter case, such as `/CARD`, may still get the 404 page.

`card` is not in `KINDS`, so no page can ping it: only opening the address
counts. What counts is decided by `isScanCountable`, which differs from the
ping test because a scan has no Origin to check: the Sec-Fetch headers are
required (`navigate` to a `document`, from anywhere but this site's own
pages), so scripts, crawlers and address-guessing tools, which send none,
stay out. The price is that a phone too old to send them (Safari before
16.4, iPhones stuck on iOS 15) is redirected but not counted. Also not
counted: prefetch and prerender (`Sec-Purpose`, `Purpose`, `X-Purpose`,
`X-Moz`), link previews and crawlers (the bot list, less the word "scan",
which a QR app's own browser may carry), and Cloudflare's verified bots.
`worker/verify-worker.mjs` case 13 pins every rule. The scan also lands on
the home page, which sends its own `page:home` ping like any other visit.

The usage page lists the count as "Card scans" on its "Also counted"
line, and charts it as "Printed cards, QR code scans". The address is
printed on paper: keep `/card` answering for as long as cards are in
circulation, even if the counter itself is ever retired (a plain redirect
then).

## Bluesky link (Nov 2026)

`https://pandionplots.com/bsky` is the address to share on Bluesky, in
posts and in the profile (Torry, Nov 15 2026: a custom counter for the
Bluesky app). It works exactly like `/card`, through the same `LINKS`
table in `worker/index.js`: `GET /bsky` (also `/bsky/`, any letter case, any query
string) adds one to the `bsky` kind and answers `302` to the home page with
`Cache-Control: no-store`, the count written through `ctx.waitUntil`;
`HEAD` gets the redirect uncounted; any other method and every look-alike
path (`/bskyx`, `/bsky/x`, `/bsky.html`, `/bluesky`) is the static site.
`wrangler.jsonc` lists `/bsky` and `/bsky/` under `run_worker_first` for
the same reason as the card (a tap on a link is a navigation).

What counts is `isScanCountable` again, with one difference: the Bluesky
link is judged by the full User-Agent list, the word "scan" included,
since nothing that follows a Bluesky link should call itself a scanner. A
tap in the Bluesky app (its in-app browser sends `Sec-Fetch-Site: none`)
and a click on bsky.app in a browser (`cross-site`) both count. Pasting
the link into a post makes Bluesky's link-preview service (`Bluesky
Cardyb`) read the page to build the preview card; it follows the redirect,
so the card shows the home page's title and image, and it is not counted
three ways over (no Sec-Fetch headers, `cardyb` on the User-Agent list, a
Cloudflare verified bot). `worker/verify-worker.mjs` case 15 pins every
rule. The visit also lands on the home page, which sends its own
`page:home` ping like any other visit.

The usage page lists the count as "Bluesky link" on its "Also counted"
line, and charts it as "Bluesky link, visits". Keep `/bsky` answering
for as long as posts link to it, even if the counter itself is ever
retired (a plain redirect then).

## Where the counts come from (Nov 2026)

Torry wanted a map of where visitors are. Cloudflare's network labels every
request with the country it came from and, on every plan, the first-level
region inside it (`request.cf.country` and `request.cf.regionCode`), worked
out from the network address before the request reaches the Worker. The
ping itself still carries nothing. Four counts also add one to a running
total for their place: every page reading (all `page:<id>` kinds together,
as `page`), `launch-day` (a browser opening the app, once a day), `card`
scans and `bsky` visits (the Bluesky link, counted exactly like the card
scans through the same `LINKS` handler). Nothing else gets a place: not `launch`, `portable`, the time bands
or the films, and never a ping the Worker does not count.

What is kept, in `places(kind, country, region, n)`: the two-letter
country code, and the two-letter state code for the United States only.
No address, no city, no region anywhere else, and no day: the totals run
from `places_since` in `meta`, the day the first place was counted.
Cloudflare's `XX` (unknown) and `T1` (Tor), and anything that is not two
capital letters, are kept as unknown (`""`). The first place ever counted
creates the table (no manual migration; `schema.sql` lists it for a fresh
database), and every write notes `places_since` if it is missing. A place
write never touches the count itself: it runs after it, and a failure there
is an undercount of places only.

`GET /api/places` answers `{updated, since, min: 5, kinds: {page,
"launch-day", card, bsky}}`, each kind holding its `total`, `countries` and
`states` as `[code, n]` lists of the places with 5 or more (most first),
`otherCountries` / `otherStates` (how many places under 5, and their
count) and `unknownCountry` / `unknownState`. The folding happens HERE,
in `placeSummary`, so no count under 5 for a single place ever leaves the
Worker; the page only draws what it is given. The states are withheld
entirely while the United States itself has fewer than 5 for that kind:
otherwise the state rows would give away a total the country list folds
into "other". Before the first place the endpoint answers with nothing
(`since: null`); without a database or with a failing one, 503. Cached
five minutes, readable from anywhere, like `/api/daily`; `/api/*` already
runs the Worker first (case 14 pins `/api/places` too).

The usage page draws it in its card's "By place" view: a world map by
country and a US map by state, one count at a time (Page readings, Browser
app, Card scans, Bluesky link), darker meaning more, a place with no number pale and
read as "fewer than 5, or none", with the numbers in a table under each
map (`website/assets/usage-map.js`). The outlines are Natural Earth's
public-domain 1:110m files, projected once (Equal Earth for the world,
Albers with Alaska and Hawaii insets for the US) into
`website/assets/usage-places-shapes.js` by
`node website/build-place-shapes.mjs <ne_110m_admin_0_countries.geojson>
<ne_110m_admin_1_states_provinces.geojson>` (both from
github.com/nvkelso/natural-earth-vector, folder `geojson/`); the source
files are not kept. A country too small for those outlines (Singapore) is
in the table only. Checks: `worker/verify-worker.mjs` cases 16 to 18 (which
pings get a place and what is kept; the folding rules; the endpoint end to
end on real SQLite) and `website/verify-counts.mjs` case 6 (the maps,
tables, keys, buttons, pointer and keyboard readings, the failure state
and 320px). History starts the day this is deployed.

## One-time setup (needs a Cloudflare login)

The live project serves `./website` as Workers static assets
(`wrangler.jsonc` has an `assets` block and `website/.assetsignore` is
honored live). Adding `main` to that config turns it into a Worker with
assets: static files are still served first, and the Worker only sees
paths that are not files, which is exactly `/api/hit/*` and `/api/counts`.

1. `npx wrangler login` (once per machine).
2. `npx wrangler d1 create pandion-counts`; let wrangler add the binding
   to `wrangler.jsonc` (its default name `pandion_counts` is what the
   Worker reads; `DB` works too).
3. Commit the config and push `main` (the git deploy binds the database).
4. `npx wrangler d1 execute pandion-counts --remote --file worker/schema.sql`
5. Deploy: either push `main` (if the project builds from git) or
   `npx wrangler deploy` from the repo root.
6. Check: `curl -s https://pandionplots.com/api/counts` answers JSON, and
   after opening the app once, `launch` is 1.

Until the binding is deployed the Worker runs without a database: pings
are dropped, `/api/counts` answers 503, the pages hide their counters.
Done Sep 25 2026 (database 59b66b38..., binding `pandion_counts`).

If the dashboard shows the project is Cloudflare Pages rather than
Workers, the same three handlers belong in `functions/api/hit/[kind].js`
and `functions/api/counts.js` at the repository root, with the D1 binding
set in the Pages project settings; nothing on the pages changes.

## Local run

`npx wrangler dev` serves the site with the Worker in front; add
`--local` D1 with the schema for a working counter. The probes do not
need it: `website/verify-counts.mjs` routes `/api/counts` and the GitHub
API to fixtures, and `standalone/verify/launch-ping-check.mjs` loads the
app under a routed pandionplots.com hostname and records the pings.

## The privacy promise, kept exactly

Three sentences on the site say what is sent (index.html's "Private by
design" pillar, about.html's "Free, private, open" paragraph, the usage
page's introduction) and support.html says "no tracking". Since Nov 2026
they also say that the site counts which of its pages are read and how
long they stay open, in those four bands, and how often the QR code on a
printed card is scanned; since Nov 15 2026 also how often the Bluesky link
is followed: still no data, no identifier, no cookie, and nothing that
could follow one visitor from page to page. Since the place counts (Nov
2026) the usage page's introduction, the About paragraph and the home page
pillar also say that page readings, app openings, card scans and Bluesky
link visits note the country they came from (and the US state), and that
no address is kept. The app's own About note (shown only by the hosted
copy) still says only that the launch ping is sent; it should gain the
same sentence with the next app release, since changing it means
rebuilding the app copy on the site.
A new site page needs a row in the `usage-rows` block at the foot of
usage.html (the Worker accepts any well-formed page id); a new tour needs
a row there and a film frame
attribute the script recognises. The app's own
About dialog says the data is never sent and, only on the hosted copy,
that one launch ping is. Keep those in step with this file.
