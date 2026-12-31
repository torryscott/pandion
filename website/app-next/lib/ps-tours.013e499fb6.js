/* ps-tours.js - workspace tours (Sep 20 2026, Torry's "Tours" item).
 *
 * ORIENTATION, not walkthroughs. A tour spotlights one landmark at a time
 * and says in a sentence what it is for. It never clicks anything, moves a
 * cursor, or changes the chart. That is the whole difference from the
 * "Show me how" walkthroughs that left the app on Sep 16 2026: those drove
 * the real engine through synthetic clicks, and the engine's rules for
 * synthetic input made them mislead. A spotlight can only be wrong about
 * WHERE a thing is, and it re-measures that on every animation frame.
 *
 * Shape: tours are data (TOURS, at the bottom). A step is a target and two
 * lines of copy. Targets are resolved LAZILY on every frame and take the
 * first VISIBLE match, because the engine rebuilds its toolbar on every
 * option echo and keeps retired chrome in the document. A step marked
 * optional is skipped when its target is not on screen (the inspector is
 * a drawer on narrow windows). The overlay lives outside #psroot and
 * carries ignore-html, so no copy, export or Notebook snapshot can contain
 * it. While a tour is open the pointer cannot reach the app underneath;
 * keys: Right or Enter next, Left back, Escape exits, Tab stays in the card.
 *
 * The shell wires the entry points (Help menu, the chart's empty state)
 * and exposes the few things a tour's prepare step needs: the workspace
 * switch, the chart-help state, opening an example, dismissing the coach.
 */
(function () {
  "use strict";

  var Z_PAD = 6;                         // breathing room around a landmark
  var GAP = 14;                          // card distance from the spotlight
  var SEEN_KEY = "psstandalone.tours.seen.v1";
  var TOURS = {};
  var ui = null;                         // overlay nodes, built once
  var live = null;                       // { id, tour, i, rect, raf, opener }

  function S() { return window.PS_SHELL || {}; }

  /* ----------------------------------------------------------- helpers */
  function visible(el) {
    if (!el || !el.getBoundingClientRect) return false;
    var r = el.getBoundingClientRect();
    if (!(r.width > 0 && r.height > 0)) return false;
    try {
      var cs = window.getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none") return false;
    } catch (ignore) {}
    return true;
  }
  function firstVisible(sel) {
    var list;
    try { list = document.querySelectorAll(sel); } catch (e) { return null; }
    for (var i = 0; i < list.length; i++) if (visible(list[i])) return list[i];
    return null;
  }
  // A phone lays the same app out differently (workspace tabs along the
  // bottom, Setup and More by name, Open and Save under Menu), so a step
  // may carry a `phone` object that replaces its target, title or body
  // there. Without one the step is shown as written.
  function onPhone() {
    try { return document.body.classList.contains("ps-phone"); } catch (e) { return false; }
  }
  function onTouch() {
    try { return document.body.classList.contains("ps-touch"); } catch (e) { return false; }
  }
  function stepOf(step) {
    if (!step || !step.phone || !onPhone()) return step;
    var out = {}, k;
    for (k in step) if (k !== "phone") out[k] = step[k];
    for (k in step.phone) out[k] = step.phone[k];
    return out;
  }
  // A finger taps, and touches and holds. It does not click or right-click.
  function touchWords(text) {
    if (!text || !onTouch()) return text;
    return String(text)
      .replace(/\bRight-click\b/g, "Touch and hold").replace(/\bright-click\b/g, "touch and hold")
      .replace(/\bDouble-click\b/g, "Double-tap").replace(/\bdouble-click\b/g, "double-tap")
      .replace(/\bClicking\b/g, "Tapping").replace(/\bclicking\b/g, "tapping")
      .replace(/\bClick\b/g, "Tap").replace(/\bclick\b/g, "tap");
  }
  function resolveTargets(step) {
    step = stepOf(step);
    var specs = step && step.target ? [].concat(step.target) : [];
    var out = [];
    for (var i = 0; i < specs.length; i++) {
      var el = typeof specs[i] === "function" ? specs[i]() : firstVisible(specs[i]);
      if (el && visible(el)) out.push(el);
    }
    return out;
  }
  // UX08 (app-next usability audit, Dec 2026). In a narrow window the chart
  // toolbar scrolls sideways, and a button scrolled out of its row still has
  // a box: at 820 px "Add to the chart" put the spotlight on Compare Groups
  // in the setup panel, where the hidden Add button would have been. The
  // landmark is now scrolled into its row before the card is placed, and
  // the spotlight is clipped to what its scrolling ancestors actually show,
  // so it can only ever sit on the control it names.
  function clipAncestors(el) {
    var out = [];
    for (var a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      var cs;
      try { cs = window.getComputedStyle(a); } catch (e) { continue; }
      var clipsX = /(auto|scroll|hidden|clip)/.test(cs.overflowX);
      var clipsY = /(auto|scroll|hidden|clip)/.test(cs.overflowY);
      if (clipsX || clipsY) out.push({ el: a, x: clipsX, y: clipsY });
    }
    return out;
  }
  function revealIn(els) {
    if (!els.length) return;
    var u = unionRect(els), anc = clipAncestors(els[0]);
    for (var i = 0; i < anc.length; i++) {
      var a = anc[i].el, ar = a.getBoundingClientRect();
      if (anc[i].x && a.scrollWidth > a.clientWidth + 1) {
        var dx = 0;
        if (u.width > ar.width || u.left < ar.left) dx = u.left - ar.left - 4;
        else if (u.right > ar.right) dx = u.right - ar.right + 4;
        if (dx) { a.scrollLeft += dx; u = unionRect(els); }
      }
      if (anc[i].y && a.scrollHeight > a.clientHeight + 1) {
        var dy = 0;
        if (u.height > ar.height || u.top < ar.top) dy = u.top - ar.top - 4;
        else if (u.bottom > ar.bottom) dy = u.bottom - ar.bottom + 4;
        if (dy) { a.scrollTop += dy; u = unionRect(els); }
      }
    }
  }
  // The part of each landmark its scrolling ancestors show; a landmark that
  // shows no part of itself is not on screen and drops out.
  function shownParts(els) {
    var out = [];
    for (var i = 0; i < els.length; i++) {
      var r = els[i].getBoundingClientRect();
      var l = r.left, t = r.top, rr = r.right, b = r.bottom;
      var anc = clipAncestors(els[i]);
      for (var k = 0; k < anc.length; k++) {
        var ar = anc[k].el.getBoundingClientRect();
        if (anc[k].x) { l = Math.max(l, ar.left); rr = Math.min(rr, ar.right); }
        if (anc[k].y) { t = Math.max(t, ar.top); b = Math.min(b, ar.bottom); }
      }
      if (rr - l > 1 && b - t > 1) out.push({ getBoundingClientRect: (function (L, T, R, B) {
        return function () { return { left: L, top: T, right: R, bottom: B, width: R - L, height: B - T }; };
      })(l, t, rr, b) });
    }
    return out;
  }
  function unionRect(els) {
    var l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
    for (var i = 0; i < els.length; i++) {
      var q = els[i].getBoundingClientRect();
      l = Math.min(l, q.left); t = Math.min(t, q.top);
      r = Math.max(r, q.right); b = Math.max(b, q.bottom);
    }
    return { left: l, top: t, right: r, bottom: b, width: r - l, height: b - t };
  }
  function readSeen() {
    try { return JSON.parse(window.__trialLocal.getItem(SEEN_KEY) || "{}") || {}; }
    catch (e) { return {}; }
  }
  function markSeen(id) {
    var s = readSeen(); s[id] = 1;
    try { window.__trialLocal.setItem(SEEN_KEY, JSON.stringify(s)); } catch (e) {}
  }
  function setBox(node, x, y, w, h) {
    node.style.left = Math.round(x) + "px";
    node.style.top = Math.round(y) + "px";
    node.style.width = Math.round(w) + "px";
    node.style.height = Math.round(h) + "px";
  }

  /* ----------------------------------------------------------- overlay */
  function build() {
    if (ui) return ui;
    var root = document.createElement("div");
    root.id = "ps-tour";
    root.className = "ps-tour ignore-html";
    root.hidden = true;
    root.innerHTML =
      '<div class="ps-tour-spot" aria-hidden="true"></div>' +
      '<div class="ps-tour-card" role="dialog" aria-labelledby="ps-tour-title" ' +
        'aria-describedby="ps-tour-body">' +
        '<div class="ps-tour-arrow" aria-hidden="true"></div>' +
        '<div class="ps-tour-head">' +
          '<span class="ps-tour-eyebrow" id="ps-tour-eyebrow"></span>' +
          '<button type="button" class="ps-tour-exit" id="ps-tour-exit" ' +
            'aria-label="Exit tour" title="Exit tour (Esc)">&times;</button>' +
        '</div>' +
        '<strong id="ps-tour-title"></strong>' +
        '<p id="ps-tour-body"></p>' +
        '<p class="ps-tour-note" id="ps-tour-note" hidden></p>' +
        '<div class="ps-tour-foot">' +
          '<div class="ps-tour-dots" id="ps-tour-dots" aria-hidden="true"></div>' +
          '<div class="ps-tour-actions">' +
            '<button type="button" class="ps-btn" id="ps-tour-back">Back</button>' +
            '<button type="button" class="ps-btn ps-primary" id="ps-tour-next">Next</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="ps-tour-live" aria-live="polite" id="ps-tour-live"></div>';
    document.body.appendChild(root);
    ui = {
      root: root,
      spot: root.querySelector(".ps-tour-spot"),
      card: root.querySelector(".ps-tour-card"),
      arrow: root.querySelector(".ps-tour-arrow"),
      eyebrow: root.querySelector("#ps-tour-eyebrow"),
      title: root.querySelector("#ps-tour-title"),
      body: root.querySelector("#ps-tour-body"),
      note: root.querySelector("#ps-tour-note"),
      dots: root.querySelector("#ps-tour-dots"),
      back: root.querySelector("#ps-tour-back"),
      next: root.querySelector("#ps-tour-next"),
      exit: root.querySelector("#ps-tour-exit"),
      liveRegion: root.querySelector("#ps-tour-live")
    };
    ui.back.addEventListener("click", back);
    ui.next.addEventListener("click", next);
    ui.exit.addEventListener("click", function () { exit(); });
    // The overlay owns the pointer for the tour's duration. A press on the
    // scrim does nothing (predictable beats clever), and preventDefault
    // keeps focus in the card so the keys keep working.
    root.addEventListener("pointerdown", function (e) {
      if (!e.target.closest || !e.target.closest(".ps-tour-card")) e.preventDefault();
    });
    return ui;
  }

  function place() {
    if (!live || !ui) return;
    var step = live.tour.steps[live.i];
    var els = resolveTargets(step);
    // UX08: keep the landmark in its scrolling row (a resize or a toolbar
    // rebuild can push it out again), then spotlight only what shows.
    if (els.length) {
      var shown = shownParts(els);
      if (shown.length < els.length) { revealIn(els); shown = shownParts(els); }
      els = shown;
    }
    var r = els.length ? unionRect(els) : null;
    // Mid-rebuild (the engine re-renders its toolbar on every echo) the
    // target can be absent for a frame: hold the last known spot rather
    // than flashing the card to the centre and back.
    if (!r && step.target && live.rect) r = live.rect;
    live.rect = r;
    var vw = window.innerWidth, vh = window.innerHeight;
    var card = ui.card, cw = card.offsetWidth, ch = card.offsetHeight;
    var left, top, side = "";
    if (r) {
      ui.spot.style.display = "";
      ui.root.classList.remove("ps-tour-nospot");
      setBox(ui.spot, r.left - Z_PAD, r.top - Z_PAD,
             r.width + 2 * Z_PAD, r.height + 2 * Z_PAD);
      var below = r.bottom + Z_PAD + GAP, above = r.top - Z_PAD - GAP - ch;
      if (below + ch <= vh - 10) { top = below; side = "top"; }
      else if (above >= 10) { top = above; side = "bottom"; }
      else if (r.right + Z_PAD + GAP + cw <= vw - 10) {
        left = r.right + Z_PAD + GAP; side = "left";
      } else if (r.left - Z_PAD - GAP - cw >= 10) {
        left = r.left - Z_PAD - GAP - cw; side = "right";
      }
      if (side === "top" || side === "bottom")
        left = Math.max(10, Math.min(vw - cw - 10, r.left - Z_PAD));
      else if (side === "left" || side === "right")
        top = Math.max(10, Math.min(vh - ch - 10, r.top - Z_PAD));
      else {   // nowhere beside it: float over the middle of the window
        left = Math.max(10, (vw - cw) / 2); top = Math.max(10, (vh - ch) / 2);
      }
    } else {
      ui.spot.style.display = "none";
      ui.root.classList.add("ps-tour-nospot");
      var host = document.getElementById("psroot");
      var hr = host && visible(host) ? host.getBoundingClientRect()
        : { left: 0, top: 0, width: vw, height: vh };
      left = Math.max(10, Math.min(vw - cw - 10, hr.left + (hr.width - cw) / 2));
      top = Math.max(10, Math.min(vh - ch - 10, hr.top + (hr.height - ch) / 2));
    }
    var key = [Math.round(left), Math.round(top), side, r ? Math.round(r.left) + "," + Math.round(r.top) + "," + Math.round(r.width) + "," + Math.round(r.height) : "-"].join("|");
    if (key === live.posKey) return;   // nothing moved: write nothing
    live.posKey = key;
    card.style.left = Math.round(left) + "px";
    card.style.top = Math.round(top) + "px";
    ui.arrow.setAttribute("data-side", side);
    if (side === "top" || side === "bottom") {
      var ax = Math.max(18, Math.min(cw - 18, (r.left + r.width / 2) - left)) - 6;
      ui.arrow.style.left = Math.round(ax) + "px"; ui.arrow.style.top = "";
    } else if (side === "left" || side === "right") {
      var ay = Math.max(18, Math.min(ch - 18, (r.top + r.height / 2) - top)) - 6;
      ui.arrow.style.top = Math.round(ay) + "px"; ui.arrow.style.left = "";
    }
  }
  function tick() {
    if (!live) return;
    place();
    live.raf = window.requestAnimationFrame(tick);
  }

  /* ------------------------------------------------------------- steps */
  function show(i, dir) {
    var steps = live.tour.steps, n = steps.length;
    dir = dir || 1;
    // An optional step whose landmark is not on screen is skipped in the
    // direction of travel, never shown pointing at nothing.
    while (i >= 0 && i < n && steps[i].optional && !resolveTargets(steps[i]).length) i += dir;
    if (i < 0) i = 0;
    if (i >= n) i = n - 1;
    live.i = i; live.rect = null; live.posKey = "";
    revealIn(resolveTargets(steps[i]));   // UX08: before the card is placed
    var step = stepOf(steps[i]);
    step = { title: touchWords(step.title), body: touchWords(step.body) };
    ui.eyebrow.textContent = live.tour.title + " \u00b7 " + (i + 1) + " of " + n;
    ui.title.textContent = step.title || "";
    ui.body.textContent = step.body || "";
    // A note from the prepare step (it opened the example) rides the first
    // card only: the user should know the chart on screen is not theirs.
    ui.note.textContent = i === 0 && live.note ? live.note : "";
    ui.note.hidden = !(i === 0 && live.note);
    var dots = "";
    for (var k = 0; k < n; k++) dots += '<span class="' + (k === i ? "ps-on" : "") + '"></span>';
    ui.dots.innerHTML = dots;
    ui.back.disabled = i === 0;
    ui.next.textContent = i === n - 1 ? "Done" : "Next";
    ui.liveRegion.textContent = "Step " + (i + 1) + " of " + n + ". " +
      (step.title ? step.title + ". " : "") + (step.body || "");
    place();
    try { ui.next.focus({ preventScroll: true }); } catch (e) { try { ui.next.focus(); } catch (ignore) {} }
  }
  function next() {
    if (!live) return;
    if (live.i >= live.tour.steps.length - 1) { exit(true); return; }
    show(live.i + 1, 1);
  }
  function back() {
    if (!live || live.i === 0) return;
    show(live.i - 1, -1);
  }
  function onKey(e) {
    if (!live) return;
    var k = e.key;
    if (k === "Escape") { e.preventDefault(); e.stopPropagation(); exit(); return; }
    if (k === "ArrowRight") { e.preventDefault(); e.stopPropagation(); next(); return; }
    if (k === "ArrowLeft") { e.preventDefault(); e.stopPropagation(); back(); return; }
    if (k === "Tab") {
      // Focus stays inside the card: exit, back, next, and around again.
      var f = [ui.exit, ui.back, ui.next].filter(function (b) { return !b.disabled; });
      var at = f.indexOf(document.activeElement);
      var to = at === -1 ? 0 : (at + (e.shiftKey ? -1 : 1) + f.length) % f.length;
      e.preventDefault(); e.stopPropagation();
      try { f[to].focus({ preventScroll: true }); } catch (ignore) {}
      return;
    }
    if (k === "Enter" && !(e.target && e.target.closest && e.target.closest(".ps-tour-card button"))) {
      e.preventDefault(); e.stopPropagation(); next();
    }
  }

  /* ------------------------------------------------------- start / end */
  function begin(id, tour, opener, note) {
    build();
    live = { id: id, tour: tour, i: 0, rect: null, raf: 0, opener: opener, posKey: "", note: note || "" };
    ui.root.classList.remove("ps-tour-anim");
    ui.root.hidden = false;
    window.addEventListener("keydown", onKey, true);
    show(0, 1);
    // Glide between steps, but never from wherever the card last sat.
    window.requestAnimationFrame(function () {
      if (live) ui.root.classList.add("ps-tour-anim");
      tick();
    });
  }
  function start(id) {
    var tour = TOURS[id];
    if (!tour) return false;
    if (live) exit(false);
    var opener = document.activeElement;
    // A prepare step may hand over a shorter tour that fits what is on
    // screen (UX07: the chart setup tour before a chart can draw).
    var go = function (note, other) {
      if (other && TOURS[other]) begin(other, TOURS[other], opener, note);
      else begin(id, tour, opener, note);
    };
    if (tour.prepare) {
      tour.prepare(go, function (msg) {
        if (msg && S().toast) S().toast(msg);
      });
    } else go();
    return true;
  }
  function exit(done) {
    if (!live) return;
    var was = live;
    if (done || was.i > 0) markSeen(was.id);
    live = null;
    if (was.raf) window.cancelAnimationFrame(was.raf);
    window.removeEventListener("keydown", onKey, true);
    if (ui) { ui.root.hidden = true; ui.root.classList.remove("ps-tour-anim"); }
    // UX05: whatever the tour set up for itself is undone on every way out
    // (Done, the close button, Escape, another tour starting, a save).
    if (was.tour.onExit) { try { was.tour.onExit(!!done); } catch (eX) {} }
    var back = was.opener && was.opener.isConnected && visible(was.opener)
      ? was.opener : firstVisible("#psroot svg");
    if (back) { try { back.focus({ preventScroll: true }); } catch (e) {} }
  }

  /* ------------------------------------------------------ the tours */
  // Charts. Every landmark is a stable handle: the engine's own data-role
  // and aria-label attributes on the toolbar, the shell's ids elsewhere.
  function waitUntil(test, ms, cb) {
    var t0 = Date.now();
    (function poll() {
      if (test()) { cb(true); return; }
      if (Date.now() - t0 > ms) { cb(false); return; }
      window.setTimeout(poll, 60);
    })();
  }
  // The first VISIBLE of several candidates (an empty state's button, or
  // the tab-strip plus once a document exists), for the union resolver.
  function firstOf() {
    var sels = Array.prototype.slice.call(arguments);
    return function () {
      for (var i = 0; i < sels.length; i++) { var el = firstVisible(sels[i]); if (el) return el; }
      return null;
    };
  }
  // The room tours only need to be standing in their room.
  function inWorkspace(ws) {
    return function (go) {
      var s = S();
      if (s.workspace && s.setWorkspace && s.workspace() !== ws) s.setWorkspace(ws);
      window.setTimeout(go, 120);
    };
  }
  TOURS.app = {
    title: "App tour",
    steps: [
      { target: firstOf("#pd-dest", "#ps-narrow-nav", ".ps-workspace-switcher"),
        phone: { target: "#ps-phone-nav" },
        title: "Four workspaces, one project",
        body: "Use Data to check your spreadsheet and Charts to make a graph. Notebook keeps a copy of a figure and its results. Layouts lets you put several figures on a page." },
      { target: firstOf("#ps-narrow-nav", "#ps-project-panel .ps-project-heading", ".sb-rail", "#ps-tabs"),
        phone: { target: "#ps-tabs",
                 body: "Tap a tab to switch between charts, Notebook sections or layouts in this workspace. For the full list, open Menu and tap Documents." },
        title: "Your documents",
        body: "Open Documents to find your charts, Notebook sections and layouts. Choose a name to open it. To save a figure in the Notebook, choose Keep while viewing the chart." },
      { target: ["#ps-load", "#ps-save"],
        phone: { target: "#ps-narrow-menu",
                 body: "Under Menu, tap Save project to download a .pand file with your data, charts, Notebook and layouts. Tap Open to use that file again." },
        title: "Open and Save project",
        body: "Save project downloads a .pand file with your data, charts, Notebook and layouts. Use Open to work with it again. Autosave keeps a separate copy in this browser." },
      { target: firstOf('[data-ps-menu="help"]', "#ps-narrow-menu"),
        title: "Help",
        body: "Open Help for chart suggestions, a glossary and a tour of each workspace. In a smaller window, look under Menu." },
      { title: "Edit directly on the chart",
        body: "Click a bar, an axis, a title or the legend to see its formatting options. You can adjust the graph as you go." }
    ]
  };
  TOURS.data = {
    title: "Data tour",
    prepare: inWorkspace("data"),
    steps: [
      { target: function () { var h = document.getElementById("ps-grid-col-0"); return h && h.parentElement; },
        phone: { body: "The icon in each header is the measure type: nominal, ordinal, continuous or ID. Tap a header, then Properties, to see the variable's properties and summary." },
        title: "Columns are variables",
        body: "The icon in each header is the measure type: nominal, ordinal, continuous or ID. Click a header to see the variable's properties and summary on the right." },
      { target: ".ps-grid-role", optional: true,
        title: "Roles on the sheet",
        body: "A column already used by a chart wears its role. Change the column's type and the chart is retyped with it." },
      { target: ["#ps-data-undo", "#ps-data-addrow"],
        title: "Editing",
        body: "Type straight into cells; Add row appends one. Every edit autosaves, and these arrows undo and redo." },
      { target: "#ps-data-find-btn",
        phone: { body: "Find searches the whole sheet and steps through the matches." },
        title: "Find",
        body: "Find searches the whole sheet and steps through the matches. Cmd or Ctrl+F opens it from anywhere in the grid." },
      { target: ["#ps-data-filter-btn", "#ps-data-hidden-columns"],
        title: "Filter and Columns",
        body: "Filter keeps rows out of every chart without deleting them; the button shows the row count while a filter is on. Columns hides and shows columns." },
      { target: "#ps-settings-panel", optional: true,
        phone: { target: "#ps-phone-setup-data",
                 body: "Select a column and Properties shows its type, levels, missing values, and a summary with the mean, median and mode." },
        title: "Variable properties",
        body: "Select a column and this rail fills with its properties: type, levels, missing values, and a summary with the mean, median and mode." },
      { target: "#ps-export", optional: true,
        phone: { target: "#ps-phone-export" },
        title: "Export data",
        body: "Export writes the sheet out as a CSV or Excel file." },
      { title: "The source of truth",
        body: "The sheet is the source of truth: every chart redraws from it." }
    ]
  };
  TOURS.notebook = {
    title: "Notebook tour",
    prepare: function (go) {
      inWorkspace("pinboard")(function () {
        var page = firstVisible("#ps-pinscroll .ps-pinpage");
        var notes = firstOf(".ps-pinpage-sel .pn-notes summary", "#ps-pinscroll .pn-notes summary");
        var actions = firstOf(".ps-pinpage-sel .ps-pinpage-actions", "#ps-pinscroll .ps-pinpage-actions");
        var steps = [
          { target: "#ps-pinscroll", title: page ? "Keep a snapshot" : "Keep your first figure",
            body: page
              ? "Each page keeps the figure and results as they were when you chose Keep in Charts."
              : "This section is empty. After the tour, open Charts and choose Keep. Come back to Notebook to see the figure and results." },
          { target: "#ps-tabs", title: "Organize with sections",
            body: "Use the plus beside the section tabs to add a section for another question or assignment." },
          { target: '.pn-segment[data-view="both"]', title: "Choose a view",
            body: "Figures + Statistics shows a graph with its tables. Switch views to focus on one or the other. The saved page stays intact." }
        ];
        if (page && actions()) steps.push({
          target: actions, title: "Use a saved figure",
          body: "At the bottom of a page, copy the image, export it or send it to a layout."
        });
        steps.push({
          target: notes() ? notes : '.pn-segment[data-view="both"]',
          title: "My notes",
          body: notes()
            ? "Open My notes to write about this page. Save project includes your notes in the .pand file."
            : "With a saved page, choose Figures + Statistics, then open My notes below the results. Your .pand project includes your notes."
        }, {
          target: "#nr-export", title: "Print preview",
          body: "Once you have a page, choose Print preview to select figures and tables. My notes stays off unless you choose it for a page."
        });
        TOURS.notebook.steps = steps;
        go();
      });
    }
  };
  TOURS.layouts = {
    title: "Layouts tour",
    prepare: inWorkspace("layout"),
    steps: [
      { target: firstOf("#ps-workspace-empty-create", 'button[aria-label="New layout"]'), optional: true,
        title: "Create a layout",
        body: "A layout is a real page at print size: letter, a slide, or a custom size. Make one here; what you see is what exports." },
      { target: ["#ps-laddchart", "#ps-laddpin", "#ps-laddlabel"], optional: true,
        title: "Add chart, Add text",
        body: "Add chart puts a live chart on the page and From Notebook drops in a kept one. Add text and Panel label give titles and letters." },
      { target: "#ps-lcanvas", optional: true,
        phone: { body: "Drag an item to place it. Snap and Smart guides line things up." },
        title: "The page",
        body: "Drag an item to place it, its corners to resize it. Snap and Smart guides in the rail line things up." },
      { target: "#ps-inspector-layout", optional: true,
        phone: { target: "#ps-phone-setup",
                 body: "Page size, orientation, margins, the grid and snapping live under Properties." },
        title: "Layout properties",
        body: "Page size, orientation, margins, the grid and snapping live here." },
      { target: "#ps-export", optional: true,
        phone: { target: "#ps-phone-export" },
        title: "Export layout",
        body: "Export writes a PDF or image at the exact page size." },
      { title: "Keep first, arrange later",
        body: "A layout follows its charts: change a chart and its panel updates." }
    ]
  };
  TOURS.charts = {
    title: "Charts tour",
    // Before the first card: be on the Charts workspace with a chart drawn.
    // No data at all means the built-in example is opened (the same thing
    // the empty state offers), so a brand-new user can take the tour from
    // a bare app; for the tour only when the project has work in it (UX05).
    // Data but no drawn chart takes the chart setup tour instead (UX07):
    // this tour's landmarks do not exist yet, and pointing at nothing would
    // be the misleading tour this player exists to avoid.
    prepare: function (go, fail) {
      var s = S();
      var before = s.workspace ? s.workspace() : "chart";
      if (s.workspace && s.setWorkspace && s.workspace() !== "chart") s.setWorkspace("chart");
      var state = s.chartHelpState ? s.chartHelpState() : "ready";
      var settle = function (note, other) {
        if (s.coachDismiss) s.coachDismiss();   // the first card says what the coach says
        window.setTimeout(function () { go(note, other); }, 40);
      };
      if (state === "ready") { settle(); return; }
      var hasData = s.tableHasData ? s.tableHasData() : true;
      if (!hasData && (s.openExampleForTour || s.openExample)) {
        // UX05: a project with work in it is set aside for the tour and
        // comes back on every way out (onExit below), not replaced.
        var temporary = s.openExampleForTour
          ? s.openExampleForTour("dose", before) : (s.openExample("dose"), false);
        if (temporary === null) { fail("The tour could not set your project aside, so it did not open the example."); return; }
        waitUntil(function () { return s.chartHelpState() === "ready"; }, 5000, function (ok) {
          if (ok) settle(temporary
            ? "The Dose response example is open for this tour only. Your project comes back when the tour ends."
            : "The Dose response example is open so there is a chart to point at.");
          else {
            if (temporary && s.endTourExample) s.endTourExample();
            fail("The example chart did not draw. Try the tour again in a moment.");
          }
        });
        return;
      }
      // UX07: data but no chart drawn yet. The landmarks of the full tour do
      // not exist, so the short setup tour runs instead: where the roles
      // are, the button that fills them, and where the full tour waits.
      if (state === "empty") { settle("", "chartSetup"); return; }
      fail("Create a chart first, then take the tour.");
    },
    onExit: function () {
      var s = S();
      if (s.tourExampleOpen && s.tourExampleOpen() && s.endTourExample) s.endTourExample();
    },
    // The stops follow the Sep 19 2026 write-up in the Craft item, in its
    // order: the setup rail, the chart, the toolbar left to right, the
    // checks in the status line, Export, and the Help menu to close.
    steps: [
      { target: "#ps-slots", optional: true,
        phone: { target: "#ps-phone-setup",
                 body: "Pick an Analysis, then choose a variable for each role. The roles are named by what they do: Category axis, Value axis. The chart redraws as you fill them." },
        title: "Chart setup",
        body: "Pick an Analysis, then drop a variable on each role. The roles are named by what they do: Category axis, Value axis. The chart redraws as you fill them." },
      { target: ['#psroot svg[data-role="gb2-chart-svg"]', "#psroot svg"],
        title: "One rule runs this room",
        body: "To change a thing, click the thing. A bar, a label, an axis, the legend: each opens its own small editor with only its settings." },
      { target: ['[data-role="graphtype-trigger"]', '[data-role="palette-trigger"]'],
        title: "Type and theme",
        body: "The toolbar's left end says what kind of chart this is. Click it to switch types without losing your styling. Theme holds the palettes and any looks you have saved." },
      { target: firstOf("#pd-stats", 'button[title="Statistics"]'),
        title: "The numbers",
        body: "Statistics shows the numbers behind your chart. Choose Keep to save the figure and its results in the Notebook." },
      { target: firstOf("#pd-format", '[data-role="chart-toolbar"] [data-role="setting-search-trigger"]'),
        phone: { target: "#ps-phone-more",
                 body: "Show or hide parts hides parts of the chart and brings them back. Chart settings holds the whole-chart options. Find searches every setting by name when you cannot remember where one lives. All three are under More." },
        title: "Hide, settings, find",
        body: "Use Format to show or hide chart elements and change settings. In a smaller window, choose Find on the chart toolbar to look up a setting." },
      { target: '[data-role="annotate-trigger"],button[data-studio-add]',
        phone: { target: "#ps-phone-more",
                 body: "Add puts things on the chart: error bars, data points, reference lines, brackets. Each opens its own panel once it is there. It is under More." },
        title: "Annotate",
        body: "Add text, a figure note, reference lines, brackets or shapes. For error bars and individual points, use Format or the chart toolbar in a smaller window." },
      { target: "#ps-status-check", optional: true,
        phone: { target: "#ps-phone-status",
                 body: "The line under the project name: every chart is checked for things that mislead, like a cut axis or colors that merge. Tap it to read the list." },
        title: "Check my chart",
        body: "The status line at the bottom: every chart is checked for things that mislead, like a cut axis or colors that merge. Click it to read the list." },
      { target: "#ps-export", optional: true,
        phone: { target: "#ps-phone-export",
                 body: "Export gives PDF, PNG and SVG at the chart's real size, and Share sends a picture to another app. Zoom, under More, only changes how big it looks here; the grip at the chart's corner sets the size that exports." },
        title: "Export",
        body: "Export gives PDF, PNG and SVG at the chart's real size. Fit window on the toolbar only changes how big it looks here; the grip at the chart's corner sets the size that exports." },
      { target: '[data-ps-menu="help"]', optional: true,
        phone: { target: "#ps-narrow-menu",
                 body: "Not sure which chart fits your data? Which graph should I use? lives in Help, under Menu, with Check my chart, the glossary, and these tours." },
        title: "Which graph?",
        body: "Not sure which chart fits your data? Which graph should I use? lives in the Help menu, with Check my chart, the glossary, and these tours." }
    ]
  };

  // UX07 (app-next usability audit, Dec 2026). "New here? Tour this
  // workspace" sat on the empty chart a new user sees right after importing
  // data, and refused: "Assign variables so this chart draws, then take the
  // tour." This is the tour for that moment. It never assigns anything; it
  // shows where the roles are and hands over to the full tour once the
  // chart draws.
  TOURS.chartSetup = {
    title: "Chart setup tour",
    steps: [
      { target: "#ps-slots", optional: true,
        phone: { target: "#ps-phone-setup",
                 body: "Setup holds this chart's Analysis and its roles. Choose a variable for each role and the chart draws." },
        title: "Your chart's roles",
        body: "Chart setup holds the Analysis and its roles, named by what they do: Category axis, Value axis. Drop a variable on each role and the chart draws." },
      { target: ["#ps-empty-choose", "#ps-empty-example", "#ps-empty-module"], optional: true,
        title: "Fill them from here",
        body: "This button opens the first empty role with the variables that can fill it. Pick one for each role." },
      { target: "#ps-empty-hmc", optional: true,
        title: "Not sure which chart?",
        body: "Help me choose asks a few questions about your data and sets up a chart that fits." },
      { target: '[data-ps-menu="help"]', optional: true,
        phone: { target: "#ps-narrow-menu" },
        title: "The full tour",
        body: "Once your chart draws, Help, then Tour the Charts workspace, shows the toolbar, the statistics, the checks and Export." }
    ]
  };

  window.PS_TOURS = {
    start: start,
    exit: function () { exit(false); },
    next: next,
    back: back,
    active: function () { return live ? { id: live.id, step: live.i, of: live.tour.steps.length } : null; },
    seen: function (id) { return !!readSeen()[id]; },
    forget: function () { try { window.__trialLocal.removeItem(SEEN_KEY); } catch (e) {} },
    list: function () { return Object.keys(TOURS); },
    define: function (id, tour) { TOURS[id] = tour; }
  };
})();
