// The usage page as a dashboard (Nov 2026, replacing its three long tables
// and the chart a row opened).
//
// One period switch (7 days, 30 days, all time) drives four headline tiles,
// a quieter "Also counted" line, and one card that shows the chosen count
// Over time (by day, week or month, with the pointer and the arrow keys
// reading each point), By place (assets/usage-map.js, its own count switch
// hidden and driven from here) or as Numbers (the chart as a table; for
// Countries, the list of countries). Under the card a count made of parts
// has one closed line, "Which downloads", "Which pages" or "Which films",
// that opens every file, page or film for the period; a row there shows
// that one item over time, with a link back. The address remembers the
// count, the view, the period and an open Which line (#m=...&t=...&r=...&w=1).
//
// Data: GET /api/daily and /api/places from the Worker (worker/index.js) and
// GitHub's Releases API for the installers and the jamovi module. A day runs
// midnight to midnight UTC; a day a counter ran and nobody came is a zero.
// Downloads over all time take GitHub's own totals, which reach back before
// the site began noting them every hour; over 7 or 30 days they come from
// that hourly record.
(function () {
  var root = document.querySelector('.dash-page');
  if (!root) return;
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
    'August', 'September', 'October', 'November', 'December'];
  var WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var DAY = 86400000;
  function fmtN(n) { return Number(n).toLocaleString('en-US'); }
  function fmtDate(iso) {
    if (!iso) return '-';
    var d = new Date(iso.length === 10 ? iso + 'T00:00:00Z' : iso);
    if (isNaN(d.getTime())) return '-';
    return d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
  }
  function dayMs(iso) { return Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)); }
  function isoOf(ms) { return new Date(ms).toISOString().slice(0, 10); }
  function todayMs() { return dayMs(new Date().toISOString()); }
  function dShort(ms) { var d = new Date(ms); return d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()]; }
  function dLong(ms) {
    var d = new Date(ms);
    return WEEKDAYS[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
  }
  function yearOf(ms) { return new Date(ms).getUTCFullYear(); }
  var regionNames = null;
  try { regionNames = new Intl.DisplayNames(['en'], { type: 'region' }); } catch (e) { regionNames = null; }
  function countryName(code) { try { return regionNames ? regionNames.of(code) : code; } catch (e) { return code; } }

  // The pages of the site and the Learn films the page lists, by name: the
  // usage-rows block at the foot of usage.html. A new page needs a row there
  // (the Worker counts any page id; this page shows the ones it can name).
  var ROWS = { pages: [], films: [] };
  try { ROWS = JSON.parse(document.getElementById('usage-rows').textContent); } catch (e) {}
  ROWS.pages = ROWS.pages || []; ROWS.films = ROWS.films || [];
  // The counts the site keeps itself.
  var NAME = {
    'launch-day': 'Browser app, days it was opened (one per browser per day)',
    'launch': 'Browser app, every start (reloads included)',
    'portable': 'Portable HTML file, download clicks',
    'card': 'Printed cards, QR code scans',
    'bsky': 'Bluesky link, visits'
  };

  // GitHub serves the installers and the jamovi module; each release asset
  // carries a download count. Update feeds, differential-update files and the
  // macOS auto-update archive are not in this map, so they never show.
  var LABELS = {
    'Pandion-Plots-macOS.dmg': 'Desktop app for macOS (.dmg)',
    'Pandion-Plots-Windows-x64.exe': 'Desktop app for Windows (.exe)',
    'pandion-macos-arm64-jamovi28.jmo': 'jamovi module, macOS (Apple silicon), jamovi 28',
    'pandion-macos-arm64.jmo': 'jamovi module, macOS (Apple silicon), jamovi 2.7',
    'pandion-macos-x64-jamovi28.jmo': 'jamovi module, macOS (Intel), jamovi 28',
    'pandion-macos-x64.jmo': 'jamovi module, macOS (Intel), jamovi 2.7',
    'pandion-win-x64-jamovi28.jmo': 'jamovi module, Windows, jamovi 28',
    'pandion-win-x64.jmo': 'jamovi module, Windows, jamovi 2.7'
  };
  // Releases before the rename (plotstudio-*.jmo) fold into the jamovi 2.7
  // files: the same module under its earlier name.
  var ALIASES = { 'plotstudio-macos-arm64.jmo': 'pandion-macos-arm64.jmo', 'plotstudio-win-x64.jmo': 'pandion-win-x64.jmo' };
  // The three kinds of download, each file under its own.
  var DL_GROUPS = [
    { id: 'desktop', name: 'Desktop app', prefix: 'Desktop app for ',
      assets: ['Pandion-Plots-macOS.dmg', 'Pandion-Plots-Windows-x64.exe'] },
    { id: 'jamovi', name: 'jamovi module', prefix: 'jamovi module, ',
      assets: ['pandion-macos-arm64-jamovi28.jmo', 'pandion-macos-arm64.jmo', 'pandion-macos-x64-jamovi28.jmo',
               'pandion-macos-x64.jmo', 'pandion-win-x64-jamovi28.jmo', 'pandion-win-x64.jmo'] },
    { id: 'portable', name: 'Portable HTML file', kinds: ['portable'] }
  ];
  var NOUNS = {
    'launch': { day: ['start', 'starts'], span: ['start', 'starts'] },
    'launch-day': { day: ['browser', 'browsers'], span: ['browser-day', 'browser-days'] },
    'portable': { day: ['download click', 'download clicks'], span: ['download click', 'download clicks'] },
    'card': { day: ['scan', 'scans'], span: ['scan', 'scans'] },
    'bsky': { day: ['visit', 'visits'], span: ['visit', 'visits'] }
  };
  var DOWNLOAD_NOUN = { day: ['download', 'downloads'], span: ['download', 'downloads'] };
  var PAGE_NOUN = { day: ['reading', 'readings'], span: ['reading', 'readings'] };
  var TOUR_NOUN = { day: ['start', 'starts'], span: ['start', 'starts'] };

  var MEASURES = {
    // The Browser app tile counts every start. Places are noted once per
    // browser per day, so its map shows the days the app was opened, and says so.
    browser: { title: NAME.launch, kinds: ['launch'], noun: NOUNS.launch, place: 'launch-day',
      placeNote: 'Places are noted once per browser per day, so this map counts the days the app was opened, not every start.' },
    downloads: { title: 'Downloads: the desktop app, the jamovi module and the portable file', assets: Object.keys(LABELS),
      kinds: ['portable'], noun: DOWNLOAD_NOUN, numbers: 'downloads', drillLabel: 'All downloads' },
    pages: { title: 'Page readings, every page of this site', prefix: 'page:', noun: PAGE_NOUN, place: 'page',
      numbers: 'pages', drillLabel: 'All pages' },
    countries: { title: 'Countries page readings came from', place: 'page', noTime: true, numbers: 'countries' },
    days: { title: NAME['launch-day'], kinds: ['launch-day'], noun: NOUNS['launch-day'], place: 'launch-day' },
    card: { title: NAME.card || 'Printed cards, QR code scans', kinds: ['card'], noun: NOUNS.card, place: 'card' },
    bsky: { title: NAME.bsky || 'Bluesky link, visits', kinds: ['bsky'], noun: NOUNS.bsky, place: 'bsky' },
    films: { title: 'Learn films, times started', prefix: 'tour:', suffix: ':start', noun: TOUR_NOUN,
      numbers: 'films', drillLabel: 'All films' }
  };
  var RANGES = { '7': 7, '30': 30, 'all': 0 };
  var RANGE_WORDS = { '7': 'in the last 7 days', '30': 'in the last 30 days' };
  var PERIOD = { '7': 'The last 7 days', '30': 'The last 30 days', 'all': 'All time' };
  var NO_PLACE = {
    downloads: 'GitHub does not say where downloads come from.',
    page: 'Places are counted for all page readings together, not page by page.',
    other: 'Only page readings, days the app was opened, card scans and Bluesky link visits are counted by place.'
  };

  var q = function (role) { return root.querySelector('[data-role="' + role + '"]'); };
  var tiles = [].slice.call(root.querySelectorAll('.tile'));
  var alsoBtns = [].slice.call(root.querySelectorAll('.also-item'));
  var rangeBtns = [].slice.call(root.querySelectorAll('.dash-bar [data-range]'));
  var tabBtns = [].slice.call(q('ex-tabs').querySelectorAll('[data-tab]'));
  var binBtns = [].slice.call(root.querySelectorAll('[data-panel="time"] [data-bin]'));
  var panels = {};
  [].forEach.call(root.querySelectorAll('[data-panel]'), function (p) { panels[p.getAttribute('data-panel')] = p; });
  var titleEl = q('ex-title'), backBtn = q('ex-back'), totalEl = q('ex-total'), plot = q('ex-plot'),
      noteEl = q('ex-note'), live = q('ex-live'), thead = q('ex-thead'), tbody = q('ex-tbody'),
      tableNote = q('ex-table-note'), placeNote = q('ex-place-note');
  var whichEl = q('ex-which'), whichLabel = q('ex-which-label'), whichHint = q('ex-which-hint'),
      whichThead = q('ex-which-thead'), whichTbody = q('ex-which-tbody'), whichNote = q('ex-which-note'),
      whichScroll = q('ex-which-scroll'), whichLead = q('ex-which-lead');
  var statusEl = root.querySelector('[data-role="usage-status"]');

  // key: a tile or Also-counted measure; drill: one file/page/film under its
  // parent (a tile), shown in the card with a link back to the parent.
  // which: the "Which pages / films / downloads" line is open (it stays open
  // while you move between counts); prevTab: the view to go back to after a drill.
  var state = { range: 'all', key: 'browser', m: MEASURES.browser, drill: null, tab: 'time', bin: null,
    which: false, prevTab: 'time',
    daily: null, dailyFailed: false, gh: null, ghFailed: false, places: null, placesFailed: false };

  // ---- data, each source on its own; a failure leaves dashes and a note
  function getJSON(url, opts) {
    return fetch(url, opts).then(function (r) { if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); });
  }
  getJSON('/api/daily').then(function (j) { state.daily = j; renderAll(); },
    function () { state.dailyFailed = true; renderAll(); });
  getJSON('https://api.github.com/repos/torryscott/pandion/releases?per_page=100',
    { headers: { 'Accept': 'application/vnd.github+json' } }).then(function (rels) {
      var sums = {};
      (rels || []).forEach(function (rel) {
        (rel.assets || []).forEach(function (a) {
          var name = ALIASES[a.name] || a.name;
          if (!LABELS[name]) return;
          var s = sums[name] || (sums[name] = { count: 0, since: null });
          s.count += Number(a.download_count) || 0;
          var at = a.created_at || '';
          if (at && (!s.since || at < s.since)) s.since = at;
        });
      });
      state.gh = sums; renderAll();
    }, function () { state.ghFailed = true; renderAll(); });
  getJSON('/api/places').then(function (j) { state.places = j; renderAll(); },
    function () { state.placesFailed = true; renderAll(); });

  // ---- a count's days, zeros included, from its own first day to today
  function kindsOf(m) {
    if (m.kinds) return m.kinds;
    var h = (state.daily && state.daily.hits) || {};
    return m.prefix ? Object.keys(h).filter(function (k) {
      return k.indexOf(m.prefix) === 0 && (!m.suffix || k.slice(-m.suffix.length) === m.suffix);
    }) : [];
  }
  function seriesOf(m) {
    var daily = state.daily;
    if (!daily || m.noTime) return null;
    var byDay = {}, start = null;
    function add(list) { (list || []).forEach(function (p) { byDay[p[0]] = (byDay[p[0]] || 0) + (Number(p[1]) || 0); }); }
    function begin(s) { if (s && (!start || s < start)) start = s; }
    if (m.assets) {
      // The files' history starts at the first hourly check; a count charted
      // with them (the portable file's clicks) starts the same day, so the
      // chart adds like for like.
      var dl = daily.downloads || {};
      Object.keys(dl).forEach(function (name) { if (m.assets.indexOf(ALIASES[name] || name) >= 0) add(dl[name]); });
      if (!daily.downloadsSince) return null;
      begin(daily.downloadsSince);
      kindsOf(m).forEach(function (k) { add((daily.hits || {})[k]); });
    } else kindsOf(m).forEach(function (k) {
      add((daily.hits || {})[k]);
      begin((daily.hitsSinceOf || {})[k] || daily.hitsSince);
    });
    if (!start) return null;
    var from = dayMs(start), to = todayMs(), days = [];
    Object.keys(byDay).forEach(function (k) { to = Math.max(to, dayMs(k)); });
    for (var t = from; t <= to; t += DAY) days.push({ t: t, n: byDay[isoOf(t)] || 0 });
    return { from: from, to: to, days: days };
  }
  function windowOf(series) {
    var n = RANGES[state.range], from = n ? series.to - (n - 1) * DAY : series.from;
    var clipped = n > 0 && from < series.from;
    if (from < series.from) from = series.from;
    return { from: from, to: series.to, clipped: clipped, days: series.days.filter(function (d) { return d.t >= from; }) };
  }
  function binStart(t, bin) {
    if (bin === 'day') return t;
    var d = new Date(t);
    if (bin === 'week') return t - ((d.getUTCDay() + 6) % 7) * DAY;
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
  }
  function binned(win, bin) {
    var out = [], cur = null;
    win.days.forEach(function (d) {
      var k = binStart(d.t, bin);
      if (!cur || cur.key !== k) { cur = { key: k, from: d.t, to: d.t, n: 0 }; out.push(cur); }
      cur.to = d.t; cur.n += d.n;
    });
    return out;
  }
  function defaultBin(win) {
    if (state.range !== 'all') return 'day';
    return win.days.length <= 92 ? 'day' : win.days.length <= 400 ? 'week' : 'month';
  }
  function usable(win, bin) { return bin === 'day' || binned(win, bin).length >= 2; }
  function sumOf(win) { var s = 0; win.days.forEach(function (d) { s += d.n; }); return s; }
  function placeKind(kind) { return (state.places && state.places.kinds && state.places.kinds[kind]) || null; }

  // ---- what a count comes to over the period. Downloads over all time take
  //      GitHub's own totals, which reach back before the hourly record began.
  function kindSum(kind, win) {
    var list = ((state.daily && state.daily.hits) || {})[kind] || [], s = 0;
    list.forEach(function (p) { var t = dayMs(p[0]); if (!win || (t >= win.from && t <= win.to)) s += Number(p[1]) || 0; });
    return s;
  }
  function assetSum(asset, win) {
    if (!win) return state.gh && state.gh[asset] ? state.gh[asset].count : 0;
    var dl = (state.daily && state.daily.downloads) || {}, s = 0;
    Object.keys(dl).forEach(function (n2) {
      if ((ALIASES[n2] || n2) !== asset) return;
      dl[n2].forEach(function (p) { var t = dayMs(p[0]); if (t >= win.from && t <= win.to) s += Number(p[1]) || 0; });
    });
    return s;
  }
  // The window a period means today (null = all time).
  function periodWin() {
    if (state.range === 'all') return null;
    var to = todayMs();
    return { from: to - (RANGES[state.range] - 1) * DAY, to: to };
  }
  // A sum over files and kinds for the period, or null while a source it needs is loading.
  function partsSum(assets, kinds) {
    var win = periodWin();
    if (!state.daily) return state.dailyFailed ? NaN : null;
    if ((assets || []).length && !win && !state.gh) return state.ghFailed ? NaN : null;
    var s = 0;
    (assets || []).forEach(function (a) { s += assetSum(a, win); });
    (kinds || []).forEach(function (k) { s += kindSum(k, win); });
    return s;
  }
  function valueOf(m) {
    if (m.noTime) {
      var pk = placeKind('page');
      if (!pk) return state.placesFailed ? NaN : null;
      return pk.countries.length + ((pk.otherCountries && pk.otherCountries.places) || 0);
    }
    if (m.assets) return partsSum(m.assets, m.kinds);
    return partsSum([], kindsOf(m));
  }
  function show(n) { return n === null ? '…' : isNaN(n) ? '-' : fmtN(n); }

  // ---- the tiles and the Also counted line
  var SVGNS = 'http://www.w3.org/2000/svg';
  function el(tag, attrs, parent) {
    var e = document.createElementNS(SVGNS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function spark(svg, m) {
    svg.textContent = '';
    var s = seriesOf(m);
    if (!s) return;
    var win = windowOf(s);
    var bins = binned(win, state.range === 'all' && win.days.length > 92 ? 'week' : 'day');
    // A trend line of finished days and weeks: today is only part-way
    // through, and its point would read as a drop.
    if (bins.length > 2 && bins[bins.length - 1].to === todayMs()) bins = bins.slice(0, -1);
    var max = 1, n = bins.length, W = 120, H = 34;
    bins.forEach(function (b) { if (b.n > max) max = b.n; });
    var X = function (i) { return n === 1 ? W / 2 : (i * W) / (n - 1); };
    var Y = function (v) { return H - 2 - (v / max) * (H - 6); };
    var line = bins.map(function (b, i) { return (i ? 'L' : 'M') + X(i).toFixed(2) + ' ' + Y(b.n).toFixed(2); }).join(' ');
    el('path', { d: line + ' L' + W + ' ' + H + ' L0 ' + H + ' Z', fill: 'rgba(65, 116, 153, 0.12)' }, svg);
    el('path', { d: line, fill: 'none', stroke: '#417499', 'stroke-width': 1.75, 'stroke-linejoin': 'round',
      'stroke-linecap': 'round', 'vector-effect': 'non-scaling-stroke' }, svg);
  }
  function renderSplit(host) {
    // "Desktop app 41 · jamovi module 22 · Portable file 7", for the period.
    var vals = DL_GROUPS.map(function (g) { return { name: g.name, n: partsSum(g.assets || [], g.kinds || []) }; });
    if (vals.some(function (v) { return v.n === null; })) return;
    host.textContent = '';
    vals.forEach(function (v, i) {
      if (i) host.appendChild(document.createTextNode(' · '));
      // a name and its number never part at a line break
      var pair = document.createElement('span');
      pair.style.whiteSpace = 'nowrap';
      pair.appendChild(document.createTextNode(v.name.replace('Portable HTML file', 'portable file') + ' '));
      var b = document.createElement('b');
      b.textContent = show(v.n);
      pair.appendChild(b);
      host.appendChild(pair);
    });
  }
  function renderTiles() {
    q('dash-period').textContent = PERIOD[state.range];
    rangeBtns.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-range') === state.range ? 'true' : 'false'); });
    tiles.forEach(function (btn) {
      var key = btn.getAttribute('data-measure'), m = MEASURES[key], n = valueOf(m);
      var nEl = btn.querySelector('[data-role="tile-n"]');
      nEl.textContent = show(n);
      var sp = btn.querySelector('[data-role="tile-spark"]');
      if (sp) spark(sp, m);
      var foot = btn.querySelector('[data-role="tile-foot"]');
      if (foot) foot.textContent = state.places && state.places.since ? 'Since counting by place began, ' + fmtDate(state.places.since) + '.' : '';
      var split = btn.querySelector('[data-role="tile-split"]');
      if (split) renderSplit(split);
      btn.setAttribute('aria-pressed', key === state.key ? 'true' : 'false');
      btn.setAttribute('aria-label', btn.querySelector('.tile-label').textContent.trim() + ', ' +
        btn.querySelector('.tile-sub').textContent.trim() + ': ' + nEl.textContent +
        (m.noTime ? (state.places && state.places.since ? ', since ' + fmtDate(state.places.since) : '') : ', ' + PERIOD[state.range].toLowerCase()));
    });
    alsoBtns.forEach(function (btn) {
      var key = btn.getAttribute('data-measure');
      btn.querySelector('[data-role="also-n"]').textContent = show(valueOf(MEASURES[key]));
      btn.setAttribute('aria-pressed', key === state.key ? 'true' : 'false');
    });
  }

  // ---- the card: which views a count has, and the one showing
  function blockedTabs(m) {
    var why = {};
    if (m.noTime) why.time = 'Places are kept as running totals, not by day.';
    if (!m.place) {
      var k = (m.kinds && m.kinds[0]) || '';
      why.place = m.assets || k === 'portable' ? NO_PLACE.downloads
        : k.indexOf('page:') === 0 ? NO_PLACE.page : NO_PLACE.other;
    }
    return why;
  }
  function renderCard() {
    var m = state.m, why = blockedTabs(m);
    titleEl.textContent = m.title;
    if (state.drill) { backBtn.hidden = false; backBtn.textContent = '‹ ' + MEASURES[state.key].drillLabel; }
    else backBtn.hidden = true;
    if (why[state.tab]) state.tab = ['time', 'place', 'numbers'].filter(function (t) { return !why[t]; })[0];
    tabBtns.forEach(function (b) {
      var t = b.getAttribute('data-tab');
      b.disabled = !!why[t];
      if (why[t]) b.title = why[t]; else b.removeAttribute('title');
      b.setAttribute('aria-pressed', t === state.tab ? 'true' : 'false');
    });
    Object.keys(panels).forEach(function (k) { panels[k].hidden = k !== state.tab; });
    if (state.tab === 'time') renderTime();
    else if (state.tab === 'place') renderPlace();
    else renderNumbers();
    renderWhich();
    writeHash();
  }

  // Over time: the chart usage.js draws for a row, with the period from the switch.
  var view = null;
  function message(text) {
    view = null;
    plot.textContent = '';
    var p = document.createElement('p');
    p.className = 'uc-empty';
    p.textContent = text;
    plot.appendChild(p);
    plot.removeAttribute('aria-label');
  }
  function syncBins(win, bin) {
    binBtns.forEach(function (b) {
      var name = b.getAttribute('data-bin');
      b.disabled = !win || !usable(win, name);
      b.setAttribute('aria-pressed', name === bin ? 'true' : 'false');
    });
  }
  function noun(bin, n) {
    var pair = bin === 'day' ? state.m.noun.day : state.m.noun.span;
    return n === 1 ? pair[0] : pair[1];
  }
  function binTitle(b, bin, today) {
    var soFar = b.to === today ? ', so far' : '';
    if (bin === 'day') return dLong(b.from) + (b.from === today ? ', so far' : '');
    if (b.from === b.to) return dLong(b.from) + soFar;
    if (bin === 'month') {
      var d = new Date(b.from), last = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0);
      if (new Date(b.from).getUTCDate() === 1 && (b.to === last || b.to === today)) return MONTHS_LONG[d.getUTCMonth()] + ' ' + d.getUTCFullYear() + soFar;
    }
    return dShort(b.from) + (yearOf(b.from) !== yearOf(b.to) ? ' ' + yearOf(b.from) : '') + ' to ' + dShort(b.to) + ' ' + yearOf(b.to) + soFar;
  }
  function axisLabel(b, bin, prev) {
    var y = yearOf(b.key), showYear = !prev || yearOf(prev.key) !== y;
    if (bin === 'month') return MONTHS[new Date(b.key).getUTCMonth()] + (showYear ? ' ' + y : '');
    return dShort(b.from) + (showYear && prev ? ' ' + y : '');
  }
  function niceStep(max) {
    if (max <= 4) return 1;
    var rough = max / 4, mag = Math.pow(10, Math.floor(Math.log10(rough))), r = rough / mag;
    return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 5 ? 5 : 10) * mag;
  }
  function renderTime() {
    var m = state.m, hasFiles = !!m.assets;
    totalEl.textContent = '';
    if (!state.daily) {
      syncBins(null, null); noteEl.textContent = '';
      message(state.dailyFailed ? 'The history could not be loaded right now.' : 'Loading the history…');
      return;
    }
    var series = seriesOf(m);
    noteEl.textContent = hasFiles
      ? 'GitHub keeps only a running total for each file, so the site checks it every hour and records how much it grew. ' +
        (state.daily.downloadsSince ? 'This history starts on ' + fmtDate(state.daily.downloadsSince) + '; the All time count includes every download before it. '
                : 'This chart fills in after the first check. ') + 'Days run midnight to midnight UTC.'
      : 'Days run midnight to midnight UTC.';
    if (!series) { syncBins(null, null); message('No history yet.'); return; }
    var win = windowOf(series);
    var bin = state.bin && usable(win, state.bin) ? state.bin : defaultBin(win);
    syncBins(win, bin);
    var bins = binned(win, bin);
    if (!bins.length) { message('No history yet.'); return; }
    var sum = sumOf(win);
    var big = document.createElement('b');
    big.textContent = fmtN(sum);
    totalEl.appendChild(big);
    var began = hasFiles ? 'download history began ' : 'counting began ';
    totalEl.appendChild(document.createTextNode(' ' + noun('span', sum) + ' ' +
      (state.range === 'all' ? 'since ' + fmtDate(isoOf(win.from))
        : RANGE_WORDS[state.range] + (win.clipped ? ' (' + began + fmtDate(isoOf(series.from)) + ')' : ''))));
    draw(bins, bin, todayMs());
  }
  function draw(bins, bin, today) {
    plot.textContent = '';
    var W = Math.max(240, Math.round(plot.clientWidth || 600));
    var H = W < 480 ? 210 : 250;
    var max = 0;
    bins.forEach(function (b) { if (b.n > max) max = b.n; });
    var step = niceStep(max), top = Math.max(step, Math.ceil(max / step) * step), ticks = [];
    for (var v = 0; v <= top; v += step) ticks.push(v);
    var widest = Math.max.apply(null, ticks.map(function (t) { return fmtN(t).length; }));
    var M = { l: Math.round(widest * 7.4 + 14), r: 16, t: 14, b: 30 };
    var pw = W - M.l - M.r, ph = H - M.t - M.b, n = bins.length;
    var X = function (i) { return n === 1 ? M.l + pw / 2 : M.l + (i * pw) / (n - 1); };
    var Y = function (val) { return M.t + ph - (val / top) * ph; };
    var svg = el('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, 'aria-hidden': 'true', focusable: 'false' }, plot);
    ticks.forEach(function (t) {
      el('line', { x1: M.l, x2: W - M.r, y1: Y(t), y2: Y(t), stroke: t === 0 ? '#c3cfdc' : '#edf1f6' }, svg);
      el('text', { x: M.l - 8, y: Y(t) + 4, 'text-anchor': 'end', 'font-size': 12, fill: '#5f6f80' }, svg).textContent = fmtN(t);
    });
    var K = Math.max(2, Math.floor(pw / 78)), idx = [];
    if (n <= K) for (var i = 0; i < n; i++) idx.push(i);
    else for (var j = 0; j < K; j++) { var at = Math.round(j * (n - 1) / (K - 1)); if (idx.indexOf(at) < 0) idx.push(at); }
    idx.forEach(function (i, k) {
      var anchor = n > 1 && i === 0 ? 'start' : n > 1 && i === n - 1 ? 'end' : 'middle';
      el('text', { x: X(i), y: H - 9, 'text-anchor': anchor, 'font-size': 12, fill: '#5f6f80' }, svg)
        .textContent = axisLabel(bins[i], bin, k ? bins[idx[k - 1]] : null);
    });
    var pts = bins.map(function (b, i) { return X(i).toFixed(1) + ' ' + Y(b.n).toFixed(1); });
    if (n > 1) {
      var line = 'M' + pts.join(' L');
      el('path', { d: line + ' L' + X(n - 1).toFixed(1) + ' ' + Y(0) + ' L' + X(0).toFixed(1) + ' ' + Y(0) + ' Z', fill: 'rgba(65, 116, 153, 0.12)' }, svg);
      el('path', { d: line, fill: 'none', stroke: '#417499', 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'data-role': 'uc-line' }, svg);
    }
    if (n <= 45) bins.forEach(function (b, i) { el('circle', { cx: X(i), cy: Y(b.n), r: n === 1 ? 4.5 : 3, fill: '#417499', 'data-role': 'uc-point' }, svg); });
    var cross = el('line', { y1: M.t, y2: M.t + ph, stroke: '#8a97a6', 'stroke-dasharray': '3 3', visibility: 'hidden' }, svg);
    var dot = el('circle', { r: 5.5, fill: '#fff', stroke: '#417499', 'stroke-width': 2.5, visibility: 'hidden' }, svg);
    var tip = document.createElement('div');
    tip.className = 'uc-tip';
    tip.setAttribute('data-role', 'uc-tip');
    tip.setAttribute('aria-hidden', 'true');
    tip.hidden = true;
    plot.appendChild(tip);
    plot.setAttribute('aria-label', 'Chart of ' + titleEl.textContent + ', by ' + bin);
    view = { bins: bins, bin: bin, today: today, X: X, Y: Y, M: M, pw: pw, W: W, cross: cross, dot: dot, tip: tip, active: -1 };
  }
  function point(i, announce) {
    if (!view) return;
    var b = view.bins[i], x = view.X(i), y = view.Y(b.n);
    view.active = i;
    view.cross.setAttribute('x1', x); view.cross.setAttribute('x2', x); view.cross.setAttribute('visibility', 'visible');
    view.dot.setAttribute('cx', x); view.dot.setAttribute('cy', y); view.dot.setAttribute('visibility', 'visible');
    var count = fmtN(b.n) + ' ' + noun(view.bin, b.n), when = binTitle(b, view.bin, view.today);
    view.tip.textContent = '';
    var strong = document.createElement('b');
    strong.textContent = count;
    view.tip.appendChild(strong);
    view.tip.appendChild(document.createTextNode(when));
    view.tip.hidden = false;
    var half = view.tip.offsetWidth / 2 + 2;
    view.tip.style.left = Math.min(Math.max(x, half), view.W - half) + 'px';
    var below = y - 10 < view.tip.offsetHeight + 2;
    view.tip.classList.toggle('uc-tip-below', below);
    view.tip.style.top = (below ? y + 12 : y - 10) + 'px';
    if (announce) live.textContent = count + ', ' + when;
  }
  function unpoint() {
    if (!view) return;
    view.active = -1;
    view.cross.setAttribute('visibility', 'hidden');
    view.dot.setAttribute('visibility', 'hidden');
    view.tip.hidden = true;
  }
  plot.addEventListener('pointermove', function (e) {
    if (!view) return;
    var x = e.clientX - plot.getBoundingClientRect().left, n = view.bins.length;
    var i = n === 1 ? 0 : Math.round((x - view.M.l) / view.pw * (n - 1));
    point(Math.min(n - 1, Math.max(0, i)), false);
  });
  plot.addEventListener('pointerleave', function () { if (document.activeElement !== plot) unpoint(); });
  plot.addEventListener('focus', function () { if (view && view.active < 0) point(view.bins.length - 1, true); });
  plot.addEventListener('blur', unpoint);
  plot.addEventListener('keydown', function (e) {
    if (!view) return;
    var last = view.bins.length - 1, i = view.active < 0 ? last : view.active;
    if (e.key === 'ArrowLeft') i = Math.max(0, i - 1);
    else if (e.key === 'ArrowRight') i = Math.min(last, i + 1);
    else if (e.key === 'Home') i = 0;
    else if (e.key === 'End') i = last;
    else return;
    e.preventDefault();
    point(i, true);
  });

  // By place: usage-map.js draws it; this only picks its count.
  function renderPlace() {
    var since = state.places && state.places.since;
    placeNote.textContent = (state.m.placeNote ? state.m.placeNote + ' ' : '') + 'These maps always count everything since counting by place began' +
      (since ? ', on ' + fmtDate(since) : '') + ', so the period switch above does not change them.';
    var btn = root.querySelector('[data-place-kind="' + state.m.place + '"]');
    if (btn && btn.getAttribute('aria-pressed') !== 'true') btn.click();
  }

  // Numbers: the chart as a table, newest first (for Countries, the list of countries).
  function headRow(cells, head) {
    head = head || thead;
    head.textContent = '';
    var tr = document.createElement('tr');
    cells.forEach(function (c) {
      var th = document.createElement('th'); th.scope = 'col';
      if (c && c.hidden) { var v = document.createElement('span'); v.className = 'vh'; v.textContent = c.hidden; th.appendChild(v); }
      else th.textContent = c;
      tr.appendChild(th);
    });
    head.appendChild(tr);
  }
  function addRow(cells, opts, body) {
    opts = opts || {};
    var tr = document.createElement('tr');
    if (opts.cls) tr.className = opts.cls;
    cells.forEach(function (c, i) {
      var td = document.createElement('td');
      if (i === 0 && opts.open) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'nb-row-btn'; b.textContent = c;
        b.addEventListener('click', opts.open);
        td.appendChild(b);
      } else if (c && c.bar !== undefined) {
        td.className = 'nb-bar-cell';
        var bar = document.createElement('span');
        bar.className = 'nb-bar';
        bar.style.width = Math.max(c.bar > 0 ? 2 : 0, Math.round(c.bar * 100)) + '%';
        td.appendChild(bar);
      } else td.textContent = c;
      tr.appendChild(td);
    });
    if (opts.open) {
      tr.classList.add('nb-row');
      tr.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('button, a')) return; opts.open(); });
    }
    (body || tbody).appendChild(tr);
    return tr;
  }
  function renderNumbers() {
    var m = state.m;
    tbody.textContent = ''; tableNote.textContent = '';
    var scroller = tbody.closest('.uc-numbers-scroll');
    if (scroller) scroller.classList.remove('nb-whole');
    if (m.numbers === 'countries') {
      headRow(['Country', 'Page readings']);
      var pk = placeKind('page');
      if (!pk) { addRow([state.placesFailed ? 'The places could not be loaded right now.' : 'Loading…', '-']); return; }
      pk.countries.forEach(function (c) { addRow([countryName(c[0]), fmtN(c[1])]); });
      if (pk.otherCountries && pk.otherCountries.places) addRow(['Other countries, fewer than 5 each (' + pk.otherCountries.places + (pk.otherCountries.places === 1 ? ' country' : ' countries') + ')', fmtN(pk.otherCountries.n)], { cls: 'up-row-other' });
      if (pk.unknownCountry) addRow(['Country not known', fmtN(pk.unknownCountry)], { cls: 'up-row-other' });
      tableNote.textContent = 'Since counting by place began, ' + fmtDate(state.places.since) + '.';
      return;
    }
    if (!state.daily) {
      headRow(['', '']); addRow([state.dailyFailed ? 'The history could not be loaded right now.' : 'Loading…', '']);
      return;
    }
    var series = seriesOf(m);
    if (!series) { headRow(['Day', 'Count']); addRow(['No history yet.', '-']); return; }
    var w = windowOf(series), bin = state.bin && usable(w, state.bin) ? state.bin : defaultBin(w);
    headRow([bin === 'day' ? 'Day' : bin === 'week' ? 'Week' : 'Month', 'Count']);
    var today = todayMs();
    binned(w, bin).reverse().forEach(function (b) { addRow([binTitle(b, bin, today), fmtN(b.n)]); });
    tableNote.textContent = 'Days run midnight to midnight UTC.';
  }

  // Which ones: the parts of a count for the period, in one line closed under
  // the view until wanted. A row shows that one item over time.
  var WHICH = {
    downloads: { label: 'Which downloads', hint: function (n) { return 'all ' + n + ' files, by kind'; }, lead: '' },
    pages: { label: 'Which pages', hint: function (n) { return 'all ' + n + ', most read first'; },
      lead: 'Every page of this site counts the times it was read, and how many of those readings kept it ' +
        'in front for a minute or more. A reload counts again; a page open in two tabs counts twice.' },
    films: { label: 'Which films', hint: function (n) { return 'all ' + n + ', most started first'; },
      lead: 'Each film counts the times it was started and the times it played to the end, on its Learn ' +
        'page and in the windows the home page opens.' }
  };
  function renderWhich() {
    var kind = state.m.numbers, w = !state.drill && WHICH[kind];
    whichEl.hidden = !w;
    if (!w) return;
    var win = periodWin(), H = whichThead, B = whichTbody;
    var periodHead = state.range === 'all' ? 'All time' : PERIOD[state.range].replace('The last', 'Last');
    var during = state.range === 'all' ? 'Since counting began' : RANGE_WORDS[state.range].replace(/^in/, 'In');
    var nParts = kind === 'pages' ? ROWS.pages.length : kind === 'films' ? ROWS.films.length
      : DL_GROUPS.reduce(function (t, g) { return t + (g.assets || []).length + (g.kinds || []).length; }, 0);
    whichLabel.textContent = w.label;
    whichHint.textContent = w.hint(nParts);
    whichLead.textContent = w.lead;
    whichLead.hidden = !w.lead;
    whichScroll.setAttribute('aria-label', w.label);
    whichScroll.classList.toggle('nb-whole', kind !== 'pages');
    if (whichEl.open !== state.which) whichEl.open = state.which;
    B.textContent = ''; whichNote.textContent = '';
    if (!state.daily) {
      headRow(['', ''], H); addRow([state.dailyFailed ? 'The history could not be loaded right now.' : 'Loading…', ''], null, B);
      return;
    }
    if (kind === 'downloads') {
      headRow(['Download', { hidden: 'Bar, for comparison' }, periodHead], H);
      if (!win && !state.gh && !state.ghFailed) { addRow(['Loading GitHub’s totals…', '', '-'], null, B); return; }
      var groups = DL_GROUPS.map(function (g) {
        var files = (g.assets || []).map(function (a) {
          return { name: LABELS[a].replace(g.prefix, ''), n: assetSum(a, win), drill: { assets: [a], title: LABELS[a] } };
        }).concat((g.kinds || []).map(function (k) {
          return { name: 'download clicks on this site', n: kindSum(k, win), drill: { kinds: [k], title: NAME[k] || 'Portable HTML file, download clicks' } };
        }));
        var tot = 0; files.forEach(function (f) { tot += f.n; });
        return { name: g.name, total: tot, files: files };
      });
      var max = 1;
      groups.forEach(function (g) { if (g.total > max) max = g.total; });
      groups.forEach(function (g) {
        addRow([g.name, { bar: g.total / max }, fmtN(g.total)], { cls: 'nb-group' }, B);
        g.files.forEach(function (f) {
          addRow([f.name, { bar: f.n / max }, fmtN(f.n)], { cls: 'nb-sub', open: function () {
            drill(f.drill.assets ? { title: f.drill.title, assets: f.drill.assets, noun: DOWNLOAD_NOUN }
                                 : { title: f.drill.title, kinds: f.drill.kinds, noun: NOUNS.portable }, 'downloads');
          } }, B);
        });
      });
      whichNote.textContent = (state.range === 'all'
        ? 'Desktop app and jamovi module: GitHub’s own totals, every download since each file was published. '
        : 'Desktop app and jamovi module: the site’s hourly record of GitHub’s totals' +
          (state.daily.downloadsSince ? ', kept since ' + fmtDate(state.daily.downloadsSince) : '') + '. ') +
        'Portable file: clicks on its download buttons on this site. Choose a file to see it over time.';
      return;
    }
    if (kind === 'pages') {
      headRow(['Page', 'Times read', 'A minute or more'], H);
      ROWS.pages.map(function (r, i) {
        var id = r.kind.slice(5), also = r.also || ['time:' + id + ':lt300', 'time:' + id + ':ge300'], long = 0;
        also.forEach(function (k) { long += kindSum(k, win); });
        return { r: r, i: i, read: kindSum(r.kind, win), long: long };
      }).sort(function (a, b) { return b.read - a.read || a.i - b.i; }).forEach(function (x) {
        addRow([x.r.name, fmtN(x.read), fmtN(x.long)], { open: function () {
          drill({ title: x.r.name, kinds: [x.r.kind], noun: PAGE_NOUN }, 'pages');
        } }, B);
      });
      whichNote.textContent = during + '. Choose a page to see it over time.';
      return;
    }
    headRow(['Film', 'Started', 'Played to the end'], H);
    ROWS.films.map(function (r, i) {
      var done = r.done || (r.also || [])[0];
      return { r: r, i: i, started: kindSum(r.kind, win), done: done ? kindSum(done, win) : null };
    }).sort(function (a, b) { return b.started - a.started || a.i - b.i; }).forEach(function (x) {
      addRow([x.r.name, fmtN(x.started), x.done === null ? '-' : fmtN(x.done)], { open: function () {
        drill({ title: x.r.name, kinds: [x.r.kind], noun: TOUR_NOUN }, 'films');
      } }, B);
    });
    whichNote.textContent = during + '. Choose a film to see its starts over time.';
  }
  // The summary opens and closes the line itself, at once: the browser's own
  // toggle arrives a task later, and a redraw landing in between would put
  // the line back the way it was.
  whichEl.querySelector('summary').addEventListener('click', function (e) {
    e.preventDefault();
    state.which = !whichEl.open;
    whichEl.open = state.which;
    writeHash();
  });

  function renderAll() {
    if (statusEl) statusEl.hidden = !(state.dailyFailed || state.ghFailed);
    renderTiles(); renderCard();
  }

  // ---- choosing
  function choose(key) {
    state.key = key; state.m = MEASURES[key]; state.drill = null;
    renderAll();
  }
  function drill(m, parent) {
    state.prevTab = state.tab;
    state.key = parent; state.drill = m; state.m = m; state.tab = 'time';
    renderAll();
    var card = root.querySelector('.explorer');
    if (card && card.getBoundingClientRect().top < 0 && card.scrollIntoView) card.scrollIntoView({ block: 'start' });
  }
  backBtn.addEventListener('click', function () {
    state.m = MEASURES[state.key]; state.drill = null; state.tab = state.prevTab || 'time';
    state.which = true;
    renderAll();
    var sum = whichEl.querySelector('summary');
    if (sum && !whichEl.hidden) sum.focus();
  });
  tiles.concat(alsoBtns).forEach(function (btn) { btn.addEventListener('click', function () { choose(btn.getAttribute('data-measure')); }); });
  rangeBtns.forEach(function (b) {
    b.addEventListener('click', function () { state.range = b.getAttribute('data-range'); renderAll(); });
  });
  tabBtns.forEach(function (b) {
    b.addEventListener('click', function () { if (b.disabled) return; state.tab = b.getAttribute('data-tab'); renderCard(); });
  });
  binBtns.forEach(function (b) {
    b.addEventListener('click', function () { if (b.disabled) return; state.bin = b.getAttribute('data-bin'); renderCard(); });
  });
  var lastW = 0;
  if (window.ResizeObserver) new ResizeObserver(function () {
    var w = Math.round(plot.clientWidth);
    if (w && w !== lastW && view && state.tab === 'time') { lastW = w; renderTime(); } else lastW = w;
  }).observe(plot);

  // ---- the address remembers the period, the count and the view
  function writeHash() {
    var m = state.key;
    if (state.drill) m = state.drill.assets ? 'a:' + state.drill.assets[0] : 'k:' + state.drill.kinds[0];
    var h = '#m=' + encodeURIComponent(m) + '&t=' + state.tab + '&r=' + state.range + (state.which ? '&w=1' : '');
    if (location.hash !== h && history.replaceState) history.replaceState(null, '', h);
  }
  (function readHash() {
    var p = {};
    location.hash.replace(/^#/, '').split('&').forEach(function (kv) { var i = kv.indexOf('='); if (i > 0) p[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1)); });
    if (RANGES.hasOwnProperty(p.r)) state.range = p.r;
    if (p.t === 'time' || p.t === 'place' || p.t === 'numbers') state.tab = p.t;
    if (p.w === '1') state.which = true;
    if (p.m && MEASURES[p.m]) { state.key = p.m; state.m = MEASURES[p.m]; return; }
    var a = /^a:(.+)$/.exec(p.m || ''), k = /^k:(.+)$/.exec(p.m || '');
    if (a && LABELS[a[1]]) { state.key = 'downloads'; state.drill = state.m = { title: LABELS[a[1]], assets: [a[1]], noun: DOWNLOAD_NOUN }; }
    else if (k && k[1] === 'portable') { state.key = 'downloads'; state.drill = state.m = { title: NAME.portable || 'Portable HTML file, download clicks', kinds: ['portable'], noun: NOUNS.portable }; }
    else if (k) {
      var pr = ROWS.pages.filter(function (r) { return r.kind === k[1]; })[0], tr = ROWS.films.filter(function (r) { return r.kind === k[1]; })[0];
      if (pr) { state.key = 'pages'; state.drill = state.m = { title: pr.name, kinds: [pr.kind], noun: PAGE_NOUN }; }
      else if (tr) { state.key = 'films'; state.drill = state.m = { title: tr.name, kinds: [tr.kind], noun: TOUR_NOUN }; }
    }
  })();

  renderAll();
})();
