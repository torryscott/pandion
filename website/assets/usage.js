// The usage counters on the site (Sep 2026, worker/README.md).
//
// Two small jobs, each present only where its markup is:
//   1. a[data-count="<kind>"]: the download buttons send one empty ping on
//      click (POST /api/hit/<kind>), so the portable file served from this
//      site can be counted like the GitHub-served installers are.
//   2. [data-role="foot-count"]: the home page's settled footer line ("Browser
//      app used N times since <date>"), filled
//      from GET /api/counts and shown only once it has a number.
// The usage page itself runs on assets/usage-page.js (Nov 2026).
(function () {
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function fmtDate(iso) {
    if (!iso) return '-';
    var d = new Date(iso.length === 10 ? iso + 'T00:00:00Z' : iso);
    if (isNaN(d.getTime())) return '-';
    return d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
  }
  function fmtN(n) { return Number(n).toLocaleString('en-US'); }
  function ping(kind) {
    try { if (navigator.sendBeacon) navigator.sendBeacon('/api/hit/' + kind); } catch (e) {}
  }
  function counts() {
    return fetch('/api/counts').then(function (r) {
      if (!r.ok) throw new Error('counts ' + r.status);
      return r.json();
    });
  }

  // 1. Download buttons.
  var links = document.querySelectorAll('a[data-count]');
  Array.prototype.forEach.call(links, function (a) {
    a.addEventListener('click', function () { ping(a.getAttribute('data-count')); });
  });

  // 2. The footer line.
  var foot = document.querySelector('[data-role="foot-count"]');
  if (foot) {
    counts().then(function (c) {
      var e = c && c.launch;
      if (!e || !(Number(e.count) >= 0)) return;
      foot.querySelector('[data-role="foot-count-n"]').textContent = fmtN(e.count);
      foot.querySelector('[data-role="foot-count-since"]').textContent = fmtDate(e.since);
      foot.hidden = false;
    }).catch(function () {});
  }
})();
