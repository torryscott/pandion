// Where visitors come from (Nov 2026, worker/README.md "Where the counts
// come from").
//
// [data-role="usage-places"] on usage.html: two maps, the world by country
// and the United States by state, shaded by the totals GET /api/places hands
// out for one count at a time: page readings, days the browser app was
// opened, card scans, Bluesky link visits. The Worker has already folded every place under 5 into
// "other", so this file only ever sees places of 5 or more; it never works a
// smaller count out, and a place it has no number for is drawn and described
// as "fewer than 5, or none". The outlines come from
// assets/usage-places-shapes.js (Natural Earth, built by
// website/build-place-shapes.mjs); a country too small for them is in the
// table only. Darker means more: up to five classes from 5 upward, on steps
// of 5, 10, 25, 50, 100 and so on, chosen afresh for each count and map.
//
// The pointer (or a tap) reads the place under it; with a map focused the
// arrow keys step through the listed places, most first, and the tables
// under "Show the numbers" hold every number either way.
(function () {
  var root = document.querySelector('[data-role="usage-places"]');
  if (!root) return;
  var SHAPES = window.PANDION_PLACE_SHAPES || null;
  var NS = 'http://www.w3.org/2000/svg';
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var KINDS = {
    'page': { noun: ['page reading', 'page readings'], label: 'page readings' },
    'launch-day': { noun: ['browser-day', 'browser-days'], label: 'browser-days of the app',
      note: ' (a browser counts once on each day it opens the app)' },
    'card': { noun: ['card scan', 'card scans'], label: 'card scans' },
    'bsky': { noun: ['Bluesky link visit', 'Bluesky link visits'], label: 'Bluesky link visits' }
  };
  var STEPS = [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000,
    100000, 250000, 500000, 1000000];
  var RAMP = ['#cddff2', '#9cc0e6', '#6a9ad3', '#3d6eb0', '#1f3f6b'];
  var NONE = '#e6ebf1';
  var q = function (role) { return root.querySelector('[data-role="' + role + '"]'); };
  var summaryEl = q('up-summary'), live = q('up-live');
  var state = { kind: 'page', data: null, failed: false };

  function fmtN(n) { return Number(n).toLocaleString('en-US'); }
  function fmtDate(iso) {
    if (!iso) return '-';
    var d = new Date(iso + 'T00:00:00Z');
    if (isNaN(d.getTime())) return '-';
    return d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
  }
  function noun(n) { var k = KINDS[state.kind]; return k.noun[n === 1 ? 0 : 1]; }

  var regionNames = null;
  try { regionNames = new Intl.DisplayNames(['en'], { type: 'region' }); } catch (e) { regionNames = null; }
  var shapeNames = { world: {}, us: {} };
  if (SHAPES) {
    ['world', 'us'].forEach(function (m) {
      (SHAPES[m] && SHAPES[m].shapes || []).forEach(function (s) { if (s[0]) shapeNames[m][s[0]] = s[1]; });
    });
  }
  function placeName(map, code) {
    if (map === 'world') {
      var n = null;
      try { n = regionNames && regionNames.of(code); } catch (e) { n = null; }
      if (n && n !== code) return n;
    }
    return shapeNames[map][code] || code;
  }

  // Up to five classes, each starting at a step, the first at 5. A step whose
  // range holds no listed place is merged into the class below it, so the
  // colors are spent on the places that are there (the range then reads, say,
  // "10 to 249" rather than three empty swatches).
  function classesFor(values) {
    var max = 0;
    values.forEach(function (v) { if (v > max) max = v; });
    var b = STEPS.filter(function (s) { return s <= max; });
    if (!b.length) return [];
    b = b.filter(function (lo, i) {
      if (i === 0) return true;
      var hi = i + 1 < b.length ? b[i + 1] : Infinity;
      return values.some(function (v) { return v >= lo && v < hi; });
    });
    if (b.length > 5) {
      var pick = [];
      for (var i = 0; i < 5; i++) {
        var v = b[Math.round(i * (b.length - 1) / 4)];
        if (pick.indexOf(v) < 0) pick.push(v);
      }
      b = pick;
    }
    var cols = b.length === 1 ? [RAMP[3]] : b.map(function (_, i) { return RAMP[Math.round(i * 4 / (b.length - 1))]; });
    return b.map(function (lo, i) {
      return { lo: lo, hi: i + 1 < b.length ? b[i + 1] - 1 : null, color: cols[i] };
    });
  }
  function colorOf(classes, n) {
    for (var i = classes.length - 1; i >= 0; i--) if (n >= classes[i].lo) return classes[i].color;
    return NONE;
  }

  // ---- one map: outlines, shading, legend, numbers, reading ----
  function makeMap(key, worldOrUs) {
    var el = q('up-' + key), legend = q('up-' + key + '-legend'), rows = q('up-' + key + '-rows'),
        head = q('up-' + key + '-noun');
    var m = { key: key, map: worldOrUs, el: el, byCode: {}, order: [], values: {}, at: -1, svg: null, hl: null, tip: null };
    var shapes = SHAPES && SHAPES[worldOrUs];
    if (el && shapes) {
      var svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', '0 0 ' + shapes.w + ' ' + shapes.h);
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('focusable', 'false');
      var g = document.createElementNS(NS, 'g');
      shapes.shapes.forEach(function (s) {
        var p = document.createElementNS(NS, 'path');
        p.setAttribute('d', s[2]);
        p.setAttribute('fill', NONE);
        p.setAttribute('stroke', '#ffffff');
        p.setAttribute('stroke-width', '0.7');
        p.setAttribute('stroke-linejoin', 'round');
        if (s[0]) {
          p.setAttribute('data-code', s[0]);
          (m.byCode[s[0]] = m.byCode[s[0]] || []).push(p);
        }
        g.appendChild(p);
      });
      svg.appendChild(g);
      m.hl = document.createElementNS(NS, 'g');
      m.hl.setAttribute('pointer-events', 'none');
      svg.appendChild(m.hl);
      el.appendChild(svg);
      m.svg = svg;
      m.tip = document.createElement('div');
      m.tip.className = 'uc-tip';
      m.tip.hidden = true;
      el.appendChild(m.tip);
    }

    function highlight(code) {
      if (!m.hl) return;
      while (m.hl.firstChild) m.hl.removeChild(m.hl.firstChild);
      (m.byCode[code] || []).forEach(function (p) {
        var c = document.createElementNS(NS, 'path');
        c.setAttribute('d', p.getAttribute('d'));
        c.setAttribute('fill', 'none');
        c.setAttribute('stroke', '#192E49');
        c.setAttribute('stroke-width', '2');
        c.setAttribute('vector-effect', 'non-scaling-stroke');
        c.setAttribute('stroke-linejoin', 'round');
        m.hl.appendChild(c);
      });
    }
    function textFor(code) {
      var n = m.values[code];
      return n ? fmtN(n) + ' ' + noun(n) : 'Fewer than 5, or none';
    }
    // Show the reading for a place: at the pointer when there is one, else
    // above the place's outline (or at the top of the map when the place is
    // too small for the outlines).
    function show(code, x, y) {
      if (!m.tip) return;
      highlight(code);
      m.tip.textContent = '';
      var b = document.createElement('b');
      b.textContent = placeName(m.map, code);
      m.tip.appendChild(b);
      m.tip.appendChild(document.createTextNode(textFor(code) + (m.byCode[code] ? '' : ' (too small for this map)')));
      var box = m.el.getBoundingClientRect();
      if (x === undefined) {
        var paths = m.byCode[code] || [];
        if (paths.length) {
          var r = null;
          paths.forEach(function (p) {
            var pr = p.getBoundingClientRect();
            if (!r) r = { l: pr.left, t: pr.top, rt: pr.right, b: pr.bottom };
            else { r.l = Math.min(r.l, pr.left); r.t = Math.min(r.t, pr.top); r.rt = Math.max(r.rt, pr.right); r.b = Math.max(r.b, pr.bottom); }
          });
          x = (r.l + r.rt) / 2 - box.left;
          y = r.t - box.top;
        } else { x = box.width / 2; y = 8; }
      }
      m.tip.hidden = false;
      var below = y < 56;
      m.tip.classList.toggle('uc-tip-below', below);
      var half = m.tip.offsetWidth / 2;
      m.tip.style.left = Math.max(half, Math.min(box.width - half, x)) + 'px';
      m.tip.style.top = (below ? y + 14 : y - 8) + 'px';
    }
    function hide() {
      if (m.tip) m.tip.hidden = true;
      highlight(null);
    }
    m.hide = hide;
    if (m.svg) {
      m.svg.addEventListener('pointermove', function (e) {
        var code = e.target && e.target.getAttribute && e.target.getAttribute('data-code');
        if (!code) { if (m.at < 0) hide(); return; }
        var box = m.el.getBoundingClientRect();
        show(code, e.clientX - box.left, e.clientY - box.top);
      });
      m.svg.addEventListener('pointerleave', function () { if (m.at < 0) hide(); });
      // A tap on a phone: the same reading, staying until the next tap.
      m.svg.addEventListener('click', function (e) {
        var code = e.target && e.target.getAttribute && e.target.getAttribute('data-code');
        if (!code) { hide(); return; }
        var box = m.el.getBoundingClientRect();
        show(code, e.clientX - box.left, e.clientY - box.top);
      });
    }
    if (el) {
      el.addEventListener('keydown', function (e) {
        var k = e.key, n = m.order.length;
        if (k === 'Escape') { m.at = -1; hide(); return; }
        if (['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'].indexOf(k) < 0) return;
        e.preventDefault();
        if (!n) { say('No place has 5 or more yet.'); return; }
        if (k === 'Home') m.at = 0;
        else if (k === 'End') m.at = n - 1;
        else if (k === 'ArrowRight' || k === 'ArrowDown') m.at = Math.min(n - 1, m.at + 1);
        else m.at = m.at < 0 ? 0 : Math.max(0, m.at - 1);
        var code = m.order[m.at];
        show(code);
        say(placeName(m.map, code) + ', ' + textFor(code) + ', ' + (m.at + 1) + ' of ' + n + '.');
      });
      el.addEventListener('blur', function () { m.at = -1; hide(); });
    }

    m.render = function (list, other, unknown, withheld) {
      m.values = {};
      m.order = [];
      m.at = -1;
      hide();
      (list || []).forEach(function (p) { m.values[p[0]] = p[1]; m.order.push(p[0]); });
      var classes = classesFor(m.order.map(function (c) { return m.values[c]; }));
      Object.keys(m.byCode).forEach(function (code) {
        var n = m.values[code];
        m.byCode[code].forEach(function (p) { p.setAttribute('fill', n ? colorOf(classes, n) : NONE); });
      });
      if (el) {
        el.setAttribute('aria-label', (worldOrUs === 'world' ? 'World map of ' : 'Map of the United States, ') +
          KINDS[state.kind].label + (worldOrUs === 'world' ? ' by country' : ' by state'));
      }
      // The key under the map.
      if (legend) {
        legend.textContent = '';
        var item = function (color, text) {
          var s = document.createElement('span');
          s.className = 'up-key';
          var sw = document.createElement('span');
          sw.className = 'up-sw';
          sw.style.background = color;
          s.appendChild(sw);
          s.appendChild(document.createTextNode(text));
          legend.appendChild(s);
        };
        classes.forEach(function (c) {
          item(c.color, c.hi === null ? fmtN(c.lo) + ' or more' : (c.hi === c.lo ? fmtN(c.lo) : fmtN(c.lo) + ' to ' + fmtN(c.hi)));
        });
        item(NONE, 'Fewer than 5, or none');
      }
      // The numbers.
      if (head) head.textContent = KINDS[state.kind].noun[1].charAt(0).toUpperCase() + KINDS[state.kind].noun[1].slice(1);
      if (rows) {
        rows.textContent = '';
        var row = function (name, n, cls) {
          var tr = document.createElement('tr');
          if (cls) tr.className = cls;
          var a = document.createElement('td'), b = document.createElement('td');
          a.textContent = name;
          b.textContent = n;
          tr.appendChild(a);
          tr.appendChild(b);
          rows.appendChild(tr);
        };
        var placeWord = worldOrUs === 'world' ? ['country', 'countries'] : ['state', 'states'];
        if (withheld) {
          row('The United States has fewer than 5 so far, or none, so no state is shown.', '-', 'up-row-note');
        } else {
          m.order.forEach(function (c) { row(placeName(m.map, c), fmtN(m.values[c])); });
          if (other && other.places > 0) {
            row('Other ' + placeWord[1] + ', fewer than 5 each (' + fmtN(other.places) + ' ' +
              placeWord[other.places === 1 ? 0 : 1] + ')', fmtN(other.n), 'up-row-other');
          }
          if (unknown > 0) row((worldOrUs === 'world' ? 'Country' : 'State') + ' not known', fmtN(unknown), 'up-row-other');
          if (!m.order.length && !(other && other.places > 0) && !(unknown > 0)) row('Nothing counted yet.', '-', 'up-row-note');
        }
      }
    };
    return m;
  }

  var world = makeMap('world', 'world');
  var us = makeMap('us', 'us');

  function say(text) {
    if (!live) return;
    live.textContent = '';
    setTimeout(function () { live.textContent = text; }, 30);
  }

  function render() {
    var d = state.data, k = d && d.kinds && d.kinds[state.kind];
    var none = { places: 0, n: 0 };
    if (!k) {
      world.render([], none, 0, false);
      us.render([], none, 0, false);
    } else {
      world.render(k.countries, k.otherCountries, k.unknownCountry, false);
      var usListed = (k.countries || []).some(function (p) { return p[0] === 'US'; });
      us.render(k.states, k.otherStates, k.unknownState, !usListed);
    }
    if (!summaryEl) return;
    if (state.failed) { summaryEl.textContent = 'The places could not be loaded right now.'; return; }
    if (!d) { summaryEl.textContent = 'Loading the places.'; return; }
    if (!d.since || !k || !k.total) {
      summaryEl.textContent = d.since ? 'Counting by place began on ' + fmtDate(d.since) + '; no ' +
        KINDS[state.kind].noun[1] + ' have been counted by place yet.' : 'Nothing has been counted by place yet.';
      return;
    }
    var countries = (k.countries || []).length + ((k.otherCountries && k.otherCountries.places) || 0);
    summaryEl.textContent = 'Since ' + fmtDate(d.since) + ': ' + fmtN(k.total) + ' ' + noun(k.total) +
      (KINDS[state.kind].note || '') + (countries ? ' from ' + fmtN(countries) + ' ' + (countries === 1 ? 'country' : 'countries') : '') + '.';
  }

  // The count to show.
  var buttons = root.querySelectorAll('[data-place-kind]');
  Array.prototype.forEach.call(buttons, function (b) {
    b.addEventListener('click', function () {
      var kind = b.getAttribute('data-place-kind');
      if (!KINDS[kind] || kind === state.kind) return;
      state.kind = kind;
      Array.prototype.forEach.call(buttons, function (x) {
        x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
      });
      render();
    });
  });

  render();
  fetch('/api/places').then(function (r) {
    if (!r.ok) throw new Error('places ' + r.status);
    return r.json();
  }).then(function (j) {
    state.data = j && typeof j === 'object' ? j : null;
    state.failed = !state.data;
    render();
  }, function () {
    state.failed = true;
    render();
  });
})();
