// Pandion Plots standalone - the JS data layer: per-module payload channel
// builders mirroring each jamovi .b.R's aggregation row for row (see the
// module notes in CLAUDE.md and STANDALONE-BRIEF.md). Each builder takes
// (table, roles, opts) and returns { channels: {...} } or { error: html }.
//
// Numbers retain full double precision. PSStat.sigR is a legacy identity
// helper; R payloads use jsonlite digits = I(17). Any final formatting belongs
// in labels. Parity probes: standalone/verify/m1-parity-*.
// Keep this file ASCII (escapes only).

window.PSData = (function () {
  "use strict";
  var S = window.PSStat;
  var FACET_SEP = " \u00a6 ";

  // PF11 (performance audit, Dec 2026): a LOESS curve is reused while its
  // inputs are unchanged. Every redraw rebuilt the payload, and the status
  // line rebuilt it again, so one 100,000-row chart ran the same fit three
  // times on a role change and twice more for a new title (1.6 s each).
  // The key is the inputs themselves: a 64-bit fingerprint of the exact x
  // and y bits in order, their count, the span, the level and the x grid,
  // so any change of data, filter, exclusion, grouping or setting misses.
  // A few entries are kept and the oldest goes first.
  var LOESS_MEMO = [], LOESS_MEMO_MAX = 8;
  var _fpF = new Float64Array(1), _fpU = new Uint32Array(_fpF.buffer);
  function bitsFingerprint(arrs) {
    var h1 = 0x811c9dc5 | 0, h2 = 0x01000193 | 0;
    for (var a = 0; a < arrs.length; a++) {
      var v = arrs[a];
      h1 = Math.imul(h1 ^ v.length, 0x01000193); h2 = Math.imul(h2 ^ (v.length + 0x9e3779b9), 0x85ebca6b);
      for (var i = 0; i < v.length; i++) {
        _fpF[0] = v[i];
        h1 = Math.imul(h1 ^ _fpU[0], 0x01000193); h1 = Math.imul(h1 ^ _fpU[1], 0x01000193);
        h2 = Math.imul(h2 ^ _fpU[1], 0xc2b2ae35); h2 = Math.imul(h2 ^ _fpU[0], 0x27d4eb2f);
        h2 ^= h2 >>> 15;
      }
    }
    return (h1 >>> 0).toString(36) + "." + (h2 >>> 0).toString(36);
  }
  function loessFitMemo(xs, ys, span, level, xseq) {
    var key = bitsFingerprint([xs, ys, xseq]) + "|" + xs.length + "|" +
      String(span) + "|" + String(level);
    for (var k = 0; k < LOESS_MEMO.length; k++) if (LOESS_MEMO[k].key === key) {
      var hit = LOESS_MEMO.splice(k, 1)[0];
      LOESS_MEMO.push(hit);
      return hit.out ? { xs: hit.out.xs.slice(), ys: hit.out.ys.slice() } : null;
    }
    var out = S.loessFit(xs, ys, span, level, xseq);
    LOESS_MEMO.push({ key: key, out: out ? { xs: out.xs.slice(), ys: out.ys.slice() } : null });
    if (LOESS_MEMO.length > LOESS_MEMO_MAX) LOESS_MEMO.shift();
    return out;
  }

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function isMissing(x) {
    return x == null || x === "" ||
           (typeof x === "number" && !isFinite(x));
  }
  function isFiniteNum(x) { return typeof x === "number" && isFinite(x); }
  // A short key for one item's answers in row order (post-fix audit F3);
  // the twin of gb_item_keys in R/utils.R.
  function itemKey(obs) {
    var n = obs.length, codes = {}, s1 = 0, s2 = 0, i, j;
    if (!n) return "0";
    for (i = 0; i < n; i++) {
      var v = obs[i];
      if (v == null) continue;
      var k = "~" + v, c = codes[k];
      if (c == null) {
        var t = unescape(encodeURIComponent(String(v))), h = 0;
        for (j = 0; j < t.length; j++) h += t.charCodeAt(j) * ((j + 1) * 7 + 3);
        c = codes[k] = (t.length ? h % 1000003 + 1 : 1);
      }
      var r = i + 1;
      s1 += c * (((r * 2654435761) % 4294967296) / 4294967296);
      s2 += c * ((r * 40503) % 65521 + 1);
    }
    return n + ":" + s1.toPrecision(12) + ":" + s2.toPrecision(12);
  }
  function missingNoteFor(nMissing, nTotal) {
    return nMissing > 0
      ? nMissing + " of " + nTotal + " cases not shown (missing values)"
      : "";
  }
  // Declared level order (jamovi factor semantics) restricted to the
  // levels present in the given rows (R droplevels); first-seen fallback.
  function levelsOf(table, col, presentIdx) {
    var vals = table.columns[col];
    var present = {}, i;
    for (i = 0; i < presentIdx.length; i++) {
      var v = vals[presentIdx[i]];
      if (!isMissing(v)) present[String(v)] = true;
    }
    var declared = (table.levels && table.levels[col]) || null;
    var out = [];
    if (declared) {
      for (var d = 0; d < declared.length; d++)
        if (present[declared[d]]) out.push(String(declared[d]));
    } else {
      for (var j = 0; j < presentIdx.length; j++) {
        var w = vals[presentIdx[j]];
        if (!isMissing(w) && out.indexOf(String(w)) === -1) out.push(String(w));
      }
    }
    return out;
  }
  // plotbuilder/distplotbuilder cell_stat (identical in both b.R files).
  function cellStat(vals, summaryFunc, errorType) {
    var v = [], i;
    for (i = 0; i < vals.length; i++) if (isFiniteNum(vals[i])) v.push(vals[i]);
    var n = v.length;
    if (!n) return null;
    var center = (summaryFunc === "median") ? S.median(v) : S.mean(v);
    var err = 0;
    if (n >= 2 && errorType !== "none" && summaryFunc !== "median") {
      var sd = S.sdSample(v), se = sd / Math.sqrt(n);
      // ci95c = difference-adjusted (superb): the 95% half-width TIMES
      // root 2, a visual guide for comparing two means (exact only when
      // their standard errors match). Mirrors the same switch in
      // plotbuilder.b.R cell_stat().
      err = errorType === "sd" ? sd
          : errorType === "ci95" ? se * S.qt(0.975, n - 1)
          : errorType === "ci99" ? se * S.qt(0.995, n - 1)
          : errorType === "ci95c" ? se * S.qt(0.975, n - 1) * Math.SQRT2
          : se;
    }
    return { center: center, err: err, n: n, values: v };
  }
  function titleFrom(spec, overrideKey, textKey, fallback) {
    if (spec && spec[overrideKey] === true)
      return spec[textKey] != null ? spec[textKey] : "";
    return fallback;
  }

  // ================================================================ CG
  function buildCG(table, roles, opts) {
    var xs = table.columns[roles.xvar];
    var ys = table.columns[roles.yvar];
    var gs = roles.groupVar ? table.columns[roles.groupVar] : null;
    var fs = roles.facetVar ? table.columns[roles.facetVar] : null;
    // "Mark points by": colors and shapes each point by a second variable
    // while the mean pools every point. A missing mark keeps its point
    // ("" = unmarked), so it never changes a mean or the missing count.
    // Mirrors plotbuilder.b.R cell_marks().
    var ms = roles.markVar ? table.columns[roles.markVar] : null;
    var nTotal = ys.length;

    var nMissing = 0, yFinite = [], i;
    for (i = 0; i < nTotal; i++) {
      var complete = isFiniteNum(ys[i]) && !isMissing(xs[i]) &&
                     (!gs || !isMissing(gs[i])) &&
                     (!fs || !isMissing(fs[i]));
      if (!complete) nMissing++;
      if (isFiniteNum(ys[i])) yFinite.push(i);
    }

    var xLevels = levelsOf(table, roles.xvar, yFinite);
    var gLevels = gs ? levelsOf(table, roles.groupVar, yFinite) : [];
    var fLevels = fs ? levelsOf(table, roles.facetVar, yFinite) : [];
    var hasFacet = !!fs && fLevels.length > 0;

    var synthX = [];
    if (hasFacet) {
      for (var fi = 0; fi < fLevels.length; fi++)
        for (var xi = 0; xi < xLevels.length; xi++)
          synthX.push(fLevels[fi] + FACET_SEP + xLevels[xi]);
    } else synthX = xLevels.slice();

    function cellData(fl, xl, gl) {
      var out = [], rowIds = [], marks = [];
      for (var r = 0; r < yFinite.length; r++) {
        var idx = yFinite[r];
        if (isMissing(xs[idx]) || String(xs[idx]) !== xl) continue;
        if (fs && (isMissing(fs[idx]) || String(fs[idx]) !== fl)) continue;
        if (gs && (isMissing(gs[idx]) || String(gs[idx]) !== gl)) continue;
        out.push(ys[idx]);
        rowIds.push(table.caseIds && table.caseIds[idx]
          ? table.caseIds[idx] : String(idx + 1));
        if (ms) marks.push(isMissing(ms[idx]) ? "" : String(ms[idx]));
      }
      return { values: out, rowIds: rowIds, marks: marks };
    }

    var bars = [];
    var fIter = hasFacet ? fLevels : [null];
    for (var f2 = 0; f2 < fIter.length; f2++) {
      var fl = fIter[f2];
      for (var x2 = 0; x2 < xLevels.length; x2++) {
        var xl = xLevels[x2];
        var mkx = hasFacet ? (fl + FACET_SEP + xl) : xl;
        var gIter = gLevels.length ? gLevels : [null];
        for (var g2 = 0; g2 < gIter.length; g2++) {
          var cell = cellData(fl, xl, gIter[g2]);
          var st = cellStat(cell.values,
                            opts.summaryFunc, opts.errorBarType);
          if (!st) continue;
          var cgBar = { x: mkx, group: gIter[g2],
                      mean: S.sigR(st.center), se: S.sigR(st.err),
                      n: st.n, values: st.values.map(S.sigR),
                      caseIds: cell.rowIds,
                      sourceColumns: cell.rowIds.map(function () {
                        return roles.yvar;
                      }) };
          if (ms) cgBar.marks = cell.marks;
          bars.push(cgBar);
        }
      }
    }

    var spec = opts.spec || {};
    var channels = {
      bars: bars,
      xCategories: synthX,
      groupCategories: gLevels,
      hasGroups: gLevels.length > 0,
      xLabel: titleFrom(spec, "xTitleOverride", "xTitle", roles.xvar),
      yLabel: titleFrom(spec, "yTitleOverride", "yTitle", roles.yvar),
      groupLabel: gLevels.length
        ? titleFrom(spec, "groupTitleOverride", "groupTitle", roles.groupVar)
        : "",
      facetLabel: hasFacet ? roles.facetVar : "",
      xLabelDefault: roles.xvar,
      yLabelDefault: roles.yvar,
      groupLabelDefault: roles.groupVar || "",
      facetLevels: fLevels,
      facetSeparator: hasFacet ? FACET_SEP : "",
      missingNote: missingNoteFor(nMissing, nTotal)
    };
    if (ms) {
      // The levels the chart draws, in the column's level order: a level
      // whose every row lacks x, group or panel ships no point (R keeps
      // exactly the levels its marks use).
      var used = {};
      for (var b3 = 0; b3 < bars.length; b3++)
        for (var m3 = 0; m3 < bars[b3].marks.length; m3++)
          if (bars[b3].marks[m3] !== "") used[bars[b3].marks[m3]] = true;
      channels.markLevels = levelsOf(table, roles.markVar, yFinite)
        .filter(function (l) { return used[l]; });
      channels.markLabel = roles.markVar;
    }
    return { channels: channels };
  }

  // ================================================================ dist
  function buildDist(table, roles, opts) {
    var vs = table.columns[roles.var];
    var gs = roles.groupVar ? table.columns[roles.groupVar] : null;
    var fs = roles.facetVar ? table.columns[roles.facetVar] : null;
    var gtype = opts.graphType || "histogram";
    var isCategorical = gtype === "box" || gtype === "violin" || gtype === "raincloud" || gtype === "dot";
    var nTotal = vs.length;

    var nMissing = 0, vFinite = [], i;
    for (i = 0; i < nTotal; i++) {
      var complete = isFiniteNum(vs[i]) &&
                     (!gs || !isMissing(gs[i])) &&
                     (!fs || !isMissing(fs[i]));
      if (!complete) nMissing++;
      if (isFiniteNum(vs[i])) vFinite.push(i);
    }
    if (!vFinite.length)
      return { error: "<strong>" + esc(roles.var) + "</strong> has no " +
                      "usable (non-missing) values to plot.",
               fix: { kind: "nodata", col: roles.var } };

    var gLevels = gs ? levelsOf(table, roles.groupVar, vFinite) : [];
    var fLevels = fs ? levelsOf(table, roles.facetVar, vFinite) : [];
    var hasFacet = !!fs && fLevels.length > 0;

    var bars = [];
    var fIter = hasFacet ? fLevels : [null];
    for (var f2 = 0; f2 < fIter.length; f2++) {
      var fl = fIter[f2];
      var gIter = gLevels.length ? gLevels : [null];
      for (var g2 = 0; g2 < gIter.length; g2++) {
        var gl = gIter[g2];
        var vals = [], rowIds = [];
        for (var r = 0; r < vFinite.length; r++) {
          var idx = vFinite[r];
          if (fs && (isMissing(fs[idx]) || String(fs[idx]) !== fl)) continue;
          if (gs && (isMissing(gs[idx]) || String(gs[idx]) !== gl)) continue;
          vals.push(vs[idx]);
          rowIds.push(table.caseIds && table.caseIds[idx]
            ? table.caseIds[idx] : String(idx + 1));
        }
        var st = cellStat(vals, opts.summaryFunc, opts.errorBarType);
        if (!st) continue;
        bars.push({
          x: hasFacet ? (fl + FACET_SEP + "") : "",
          group: gLevels.length ? gl : null,
          facet: hasFacet ? fl : null,
          mean: S.sigR(st.center), se: S.sigR(st.err),
          n: st.n, values: st.values.map(S.sigR), caseIds: rowIds,
          sourceColumns: rowIds.map(function () { return roles.var; })
        });
      }
    }

    if (gtype === "qq" || gtype === "density") {
      var maxN = 0;
      for (i = 0; i < bars.length; i++) maxN = Math.max(maxN, bars[i].n);
      if (maxN < 2) {
        var what = gtype === "qq" ? "A Q-Q plot" : "A density plot";
        return { error: what + " needs at least 2 non-missing values - <strong>" +
                        esc(roles.var) + "</strong> has " + maxN + ".",
                 fix: { kind: "nodata", col: roles.var } };
      }
    }

    var synthX = hasFacet
      ? fLevels.map(function (fl2) { return fl2 + FACET_SEP + ""; })
      : [""];
    var xCategories = isCategorical ? synthX : [];

    var histStat = opts.histStat || "count";
    var statTitle = histStat === "density" ? "Density"
                  : histStat === "proportion" ? "Proportion" : "Count";
    var defaultX = isCategorical ? ""
                 : gtype === "qq" ? "Theoretical Quantiles" : roles.var;
    var defaultY = isCategorical ? roles.var
                 : gtype === "histogram" || gtype === "histdensity" ? statTitle
                 : gtype === "density" ? "Density"
                 : gtype === "qq" ? "Sample Quantiles"
                 : gtype === "ecdf" ? "Cumulative Proportion"
                 : roles.var;

    var spec = opts.spec || {};
    return { channels: {
      bars: bars,
      xCategories: xCategories,
      groupCategories: gLevels,
      hasGroups: gLevels.length > 0,
      xLabel: titleFrom(spec, "xTitleOverride", "xTitle", defaultX),
      yLabel: titleFrom(spec, "yTitleOverride", "yTitle", defaultY),
      groupLabel: gLevels.length
        ? titleFrom(spec, "groupTitleOverride", "groupTitle", roles.groupVar)
        : "",
      facetLabel: hasFacet ? roles.facetVar : "",
      xLabelDefault: defaultX,
      yLabelDefault: defaultY,
      groupLabelDefault: roles.groupVar || "",
      facetLevels: fLevels,
      facetSeparator: hasFacet ? FACET_SEP : "",
      missingNote: missingNoteFor(nMissing, nTotal),
      // Punch list item 5. This used to ship empty, and the engine does not
      // degrade silently: it prints "n/a (needs 3-5000 values)" against the
      // student's real cell name, which tells them their sample size is wrong
      // when it is not. ps-stat.js now carries Royston AS R94, verified equal
      // to R's shapiro.test. Cells genuinely outside 3..5000 still get the
      // engine's message, where it is accurate.
      //
      // W is rounded to 3 dp HERE, matching what R ships: the engine formats
      // to 3 dp for display, and rounding on the producing side avoids the
      // double-rounding artifact CLAUDE.md convention 16 records (.82548 ->
      // .8255 -> "0.826" where R printed "0.825").
      distNormality: bars.map(function (b) {
        var sw = S.shapiroWilk(b.values || []);
        if (!sw) return null;
        // n is load-bearing: the engine's on-chart normality stat box prints
        // "(n = " + ne.n + ")" (graphbuilder2.js:49674), so omitting it renders
        // "n = undefined". R ships {group, facet, n, w, p}; match it exactly.
        return { group: b.group == null ? "" : String(b.group),
                 facet: b.facet == null ? "" : String(b.facet),
                 n: sw.n,
                 w: Math.round(sw.w * 1000) / 1000,
                 p: S.sigR(sw.p) };
      }).filter(function (e) { return !!e; })
    } };
  }

  // ================================================================ freq
  function buildFreq(table, roles, opts) {
    var cs = table.columns[roles.var];
    var gs = roles.groupVar ? table.columns[roles.groupVar] : null;
    var fs = roles.facetVar ? table.columns[roles.facetVar] : null;
    var gtype = opts.graphType || "bar";
    var isPie = gtype === "pie" || gtype === "donut";
    var isPareto = gtype === "pareto";
    var useGroup = !!gs && !isPie && !isPareto;
    var useFacet = !!fs && !isPie;
    var nTotal = cs.length;

    var keep = [], nMissing = 0, i;
    for (i = 0; i < nTotal; i++) {
      var ok = !isMissing(cs[i]) &&
               (!useGroup || !isMissing(gs[i])) &&
               (!useFacet || !isMissing(fs[i]));
      if (ok) keep.push(i); else nMissing++;
    }
    if (!keep.length)
      return { error: "<strong>" + esc(roles.var) + "</strong> has no " +
                      "usable (non-missing) rows to count.",
               fix: { kind: "nodata", col: roles.var } };

    var catLevels = levelsOf(table, roles.var, keep);
    var gLevels = useGroup ? levelsOf(table, roles.groupVar, keep) : [];
    var fLevels = useFacet ? levelsOf(table, roles.facetVar, keep) : [];
    var hasFacetUse = useFacet && fLevels.length > 0;

    function mkx(fl, cl) { return hasFacetUse ? (fl + FACET_SEP + cl) : cl; }
    function countOf(fl, cl, gl) {
      var n = 0;
      for (var r = 0; r < keep.length; r++) {
        var idx = keep[r];
        if (String(cs[idx]) !== cl) continue;
        if (useFacet && String(fs[idx]) !== fl) continue;
        if (useGroup && String(gs[idx]) !== gl) continue;
        n++;
      }
      return n;
    }

    var bars = [];
    var fIter = hasFacetUse ? fLevels : [null];
    for (var f2 = 0; f2 < fIter.length; f2++) {
      var fl = fIter[f2];
      for (var c2 = 0; c2 < catLevels.length; c2++) {
        var cl = catLevels[c2];
        var gIter = gLevels.length ? gLevels : [null];
        for (var g2 = 0; g2 < gIter.length; g2++) {
          var n = countOf(fl, cl, gIter[g2]);
          if (n === 0) continue;
          if (isPie) bars.push({ x: "", group: cl, mean: n, se: 0, n: n, values: [] });
          else bars.push({ x: mkx(fl, cl),
                           group: useGroup ? gIter[g2] : null,
                           facet: hasFacetUse ? fl : null,
                           mean: n, se: 0, n: n, values: [] });
        }
      }
    }

    var freqTests = computeChisqTests(bars, isPie, useGroup, hasFacetUse,
      { cats: catLevels, grps: gLevels, facets: hasFacetUse ? fLevels : [] });

    function catTotal(cl, fl) {
      var tot = 0;
      for (var b = 0; b < bars.length; b++) {
        var bar = bars[b];
        if (fl != null && bar.facet !== fl) continue;
        var key = isPie ? bar.group : bar.x;
        if (fl == null && !isPie && hasFacetUse) {
          var pre = bar.facet + FACET_SEP;
          if (String(key).indexOf(pre) === 0) key = String(key).slice(pre.length);
        } else if (fl != null) {
          var pre2 = fl + FACET_SEP;
          if (String(key).indexOf(pre2) === 0) key = String(key).slice(pre2.length);
        }
        if (key === cl) tot += bar.n;
      }
      return tot;
    }
    function sortDescStable(levels, totals) {
      var idx = levels.map(function (_, k) { return k; });
      idx.sort(function (a, b) { return (totals[b] - totals[a]) || (a - b); });
      return idx.map(function (k) { return levels[k]; });
    }

    var xCategories;
    if (isPie) xCategories = [""];
    else if (isPareto && hasFacetUse) {
      xCategories = [];
      for (var pf = 0; pf < fLevels.length; pf++) {
        var flv = fLevels[pf];
        var ftot = catLevels.map(function (cl2) { return catTotal(cl2, flv); });
        var sorted = sortDescStable(catLevels, ftot);
        for (var sc = 0; sc < sorted.length; sc++)
          xCategories.push(flv + FACET_SEP + sorted[sc]);
      }
    } else if (isPareto) {
      var tots = catLevels.map(function (cl3) { return catTotal(cl3, null); });
      xCategories = sortDescStable(catLevels, tots);
    } else if (hasFacetUse) {
      xCategories = [];
      for (var xf = 0; xf < fLevels.length; xf++)
        for (var xc = 0; xc < catLevels.length; xc++)
          xCategories.push(fLevels[xf] + FACET_SEP + catLevels[xc]);
    } else xCategories = catLevels.slice();

    var pooled = [];
    if (gs && !useGroup) pooled.push(roles.groupVar);
    if (fs && !useFacet) pooled.push(roles.facetVar);
    var pooledNote = pooled.length ? "Pooled across " + pooled.join(" and ") : "";

    var freqStat = opts.freqStat || "count";
    var statLabel = freqStat === "percent" ? "Percent"
                  : freqStat === "proportion" ? "Proportion" : "Count";
    var defaultX = isPie ? "" : roles.var;
    var defaultY = isPie ? ""
                 : (gtype === "bar" && useGroup && opts.freqPosition === "fill")
                   ? "Percent" : statLabel;

    var spec = opts.spec || {};
    return { channels: {
      bars: bars,
      freqTests: freqTests,
      freqPooledNote: pooledNote,
      xCategories: xCategories,
      groupCategories: isPie ? catLevels : gLevels,
      hasGroups: isPie ? catLevels.length > 0 : gLevels.length > 0,
      xLabel: titleFrom(spec, "xTitleOverride", "xTitle", defaultX),
      yLabel: titleFrom(spec, "yTitleOverride", "yTitle", defaultY),
      groupLabel: isPie
        ? titleFrom(spec, "groupTitleOverride", "groupTitle", roles.var)
        : (useGroup
           ? titleFrom(spec, "groupTitleOverride", "groupTitle", roles.groupVar)
           : ""),
      facetLabel: useFacet && fLevels.length ? roles.facetVar : "",
      xLabelDefault: defaultX,
      yLabelDefault: defaultY,
      groupLabelDefault: isPie ? roles.var : (useGroup ? roles.groupVar : ""),
      facetLevels: fLevels,
      facetSeparator: hasFacetUse ? FACET_SEP : "",
      missingNote: missingNoteFor(nMissing, nTotal)
    } };
  }

  // freqplotbuilder .computeChisqTests port (independence w/ Haberman
  // stdres, else equal-proportion GOF; per facet block).
  // Chi-square per panel. Every panel keeps a row (inference audit, CT-02
  // and CT-03, Dec 2026): a panel whose assigned grouping has a single
  // group used to fall through to an equal-shares test under the
  // independence heading (Site1, North only: 18 vs 2 read chi-square 12.80
  // with ".80" in the V column), a panel with one category vanished from
  // the table, and a category with no responses in a panel was left out of
  // the equal-shares test (16, 4, 0 tested as 16 vs 4, df 1). Now:
  //   - independence (a group is assigned): rows and columns with no
  //     responses in the panel are left out, and named (dropCats,
  //     dropGrps); fewer than two groups or two categories with data
  //     leaves the panel "unavailable" with the reason, never a different
  //     test;
  //   - equal shares (no group): every category on the axis counts, a
  //     category with no responses as a zero (zeroCats names them).
  function computeChisqTests(bars, isPie, useGroup, useFacet, lv) {
    var i, ri, cj;
    lv = lv || {};
    var counts = {}, seenF = [], seenC = [], seenG = [];
    for (i = 0; i < bars.length; i++) {
      var b = bars[i];
      var facetLbl = (useFacet && b.facet != null) ? String(b.facet) : "";
      var catLbl = isPie ? String(b.group) : String(b.x);
      if (facetLbl) {
        var pre = facetLbl + FACET_SEP;
        if (catLbl.indexOf(pre) === 0) catLbl = catLbl.slice(pre.length);
      }
      var grpLbl = (useGroup && b.group != null) ? String(b.group) : "";
      var key = facetLbl + "\u0000" + catLbl + "\u0000" + grpLbl;
      counts[key] = (counts[key] || 0) + b.n;
      if (seenF.indexOf(facetLbl) === -1) seenF.push(facetLbl);
      if (seenC.indexOf(catLbl) === -1) seenC.push(catLbl);
      if (seenG.indexOf(grpLbl) === -1) seenG.push(grpLbl);
    }
    var facetKeys = (useFacet && Array.isArray(lv.facets) && lv.facets.length)
      ? lv.facets.map(String) : seenF;
    var allCats = (Array.isArray(lv.cats) && lv.cats.length) ? lv.cats.map(String) : seenC;
    var allGrps = useGroup
      ? ((Array.isArray(lv.grps) && lv.grps.length) ? lv.grps.map(String) : seenG)
      : [""];
    var tests = [];
    for (var fk = 0; fk < facetKeys.length; fk++) {
      var fl = facetKeys[fk];
      var obs = allCats.map(function (c) {
        return allGrps.map(function (g) { return counts[fl + "\u0000" + c + "\u0000" + g] || 0; });
      });
      var n = 0;
      for (ri = 0; ri < allCats.length; ri++)
        for (cj = 0; cj < allGrps.length; cj++) n += obs[ri][cj];
      if (n <= 0) continue;
      var rowTot = obs.map(function (row) {
        return row.reduce(function (a, x) { return a + x; }, 0);
      });
      var colTot = allGrps.map(function (_, j) {
        return obs.reduce(function (a, row) { return a + row[j]; }, 0);
      });
      if (useGroup) {
        var rIdx = [], cIdx = [], dropCats = [], dropGrps = [];
        for (ri = 0; ri < allCats.length; ri++)
          if (rowTot[ri] > 0) rIdx.push(ri); else dropCats.push(allCats[ri]);
        for (cj = 0; cj < allGrps.length; cj++)
          if (colTot[cj] > 0) cIdx.push(cj); else dropGrps.push(allGrps[cj]);
        if (cIdx.length < 2 || rIdx.length < 2) {
          tests.push({
            facet: fl, type: "independence", n: Math.round(n),
            unavailable: cIdx.length < 2 ? "one-group" : "one-category",
            onlyGroup: cIdx.length === 1 ? allGrps[cIdx[0]] : null,
            onlyCat: rIdx.length === 1 ? allCats[rIdx[0]] : null,
            r: rIdx.length, c: cIdx.length
          });
          continue;
        }
        var r = rIdx.length, cc = cIdx.length;
        var chisq = 0, minExp = Infinity, cells = [], sres = [];
        for (var a = 0; a < r; a++) {
          sres.push([]);
          for (var bb = 0; bb < cc; bb++) {
            var o = obs[rIdx[a]][cIdx[bb]], rt = rowTot[rIdx[a]], ct = colTot[cIdx[bb]];
            var expd = rt * ct / n;
            chisq += (o - expd) * (o - expd) / expd;
            minExp = Math.min(minExp, expd);
            sres[a][bb] = (o - expd) / Math.sqrt(expd * (1 - rt / n) * (1 - ct / n));
          }
        }
        for (a = 0; a < r; a++)
          for (bb = 0; bb < cc; bb++)
            cells.push({ cat: allCats[rIdx[a]], grp: allGrps[cIdx[bb]],
                         stdres: S.sigR(sres[a][bb]) });
        var df = (r - 1) * (cc - 1);
        var tI = {
          facet: fl, type: "independence",
          chisq: S.sigR(chisq), df: df,
          p: S.sigR(S.chisqUpperP(chisq, df)),
          n: Math.round(n),
          es: S.sigR(Math.sqrt(chisq / (n * Math.min(r - 1, cc - 1)))),
          esLabel: "V",
          minExp: S.sigR(minExp),
          cells: cells, r: r, c: cc
        };
        if (dropCats.length) tI.dropCats = dropCats;
        if (dropGrps.length) tI.dropGrps = dropGrps;
        tests.push(tI);
      } else {
        var k = allCats.length;
        if (k < 2) {
          tests.push({ facet: fl, type: "gof", n: Math.round(n), unavailable: "one-category",
                       onlyCat: allCats[0], k: k });
          continue;
        }
        var expd2 = n / k, chisq2 = 0, cells2 = [], zeroCats = [];
        for (ri = 0; ri < k; ri++) {
          chisq2 += (rowTot[ri] - expd2) * (rowTot[ri] - expd2) / expd2;
          if (rowTot[ri] === 0) zeroCats.push(allCats[ri]);
        }
        for (ri = 0; ri < k; ri++)
          cells2.push({ cat: allCats[ri], grp: "",
                        stdres: S.sigR((rowTot[ri] - expd2) /
                                       Math.sqrt(expd2 * (1 - 1 / k))) });
        var tG = {
          facet: fl, type: "gof",
          chisq: S.sigR(chisq2), df: k - 1,
          p: S.sigR(S.chisqUpperP(chisq2, k - 1)),
          n: Math.round(n),
          es: S.sigR(Math.sqrt(chisq2 / n)),
          esLabel: "w",
          minExp: S.sigR(expd2),
          cells: cells2, k: k
        };
        if (zeroCats.length) tG.zeroCats = zeroCats;
        tests.push(tG);
      }
    }
    return tests;
  }

  // ================================================================ xy
  function buildXY(table, roles, opts) {
    var xcol = table.columns[roles.xvar];
    var ycol = table.columns[roles.yvar];
    var gs = roles.groupVar ? table.columns[roles.groupVar] : null;
    var fs = roles.facetVar ? table.columns[roles.facetVar] : null;
    var nTotal = xcol.length;

    // Factor columns plot as their level INDEX (1..k) with the level
    // names shipped for axis labeling (the b.R as.numeric(factor) rule).
    function numericView(col, colName) {
      // Factor-ish columns plot as level codes; continuous and NUMERIC
      // ordinal columns plot their actual values (jamovi types; legacy
      // "factor"/"numeric" names arrive normalized by the shell).
      var ty = table.types ? table.types[colName] : null;
      var numish = !!(table.numericish && table.numericish[colName]);
      // A nominal column of numbers plots its numbers, as jamovi's analyses
      // read an integer nominal (native jamovi audit NJ-04, Dec 2026): its
      // level positions changed r when the levels were put in another order.
      // Only text categories plot by position.
      var isFactor = ((ty === "factor" || ty === "nominal") && !numish) ||
                     ((ty === "ordinal" || ty === "id") && !numish);
      if (!isFactor) {
        // ordHint: the user TYPED this numeric column Ordinal, so the
        // engine may jitter it (capped inside a value's own step) even
        // though no levels ship - without the hint the jitter slider was
        // silently dead on numeric rating scales (Aug 2026).
        return { vals: col.map(function (v) {
                   if (isFiniteNum(v)) return v;
                   if (typeof v === "string" && v.trim() !== "" && isFinite(Number(v)))
                     return Number(v);
                   return NaN;
                 }),
                 levels: [], ordHint: ty === "ordinal" };
      }
      var lv = (table.levels && table.levels[colName]) || levelsOf(table, colName,
        col.map(function (_, k) { return k; }));
      var map = {};
      for (var k2 = 0; k2 < lv.length; k2++) map[lv[k2]] = k2 + 1;
      return { vals: col.map(function (v) {
                 return isMissing(v) ? NaN : (map[String(v)] || NaN);
               }),
               levels: lv.map(String) };
    }
    var xv = numericView(xcol, roles.xvar), yv = numericView(ycol, roles.yvar);

    var nMissing = 0, rowsIdx = [], i;
    for (i = 0; i < nTotal; i++) {
      // CFG-07 (configuration audit, Dec 2026): a row with no value for an
      // assigned group or panel variable is not drawn. It used to be plotted
      // with an empty group, which the engine painted in the FIRST group's
      // color while leaving it out of every fit, and a missing panel value
      // was counted as missing yet plotted anyway. It is counted in the
      // "not shown" note instead, the rule Compare Groups already follows.
      var complete = isFinite(xv.vals[i]) && isFinite(yv.vals[i]) &&
                     (!gs || !isMissing(gs[i])) &&
                     (!fs || !isMissing(fs[i]));
      if (!complete) nMissing++;
      else rowsIdx.push(i);
    }

    var gLevels = gs ? levelsOf(table, roles.groupVar, rowsIdx) : [];
    var fLevels = fs ? levelsOf(table, roles.facetVar, rowsIdx) : [];
    var hasGroup = !!gs;
    var hasFacet = !!fs;

    var xs = rowsIdx.map(function (idx) { return xv.vals[idx]; });
    var ys2 = rowsIdx.map(function (idx) { return yv.vals[idx]; });
    var groups = gs ? rowsIdx.map(function (idx) {
      return isMissing(gs[idx]) ? null : String(gs[idx]);
    }) : null;
    var facets = fs ? rowsIdx.map(function (idx) {
      return isMissing(fs[idx]) ? null : String(fs[idx]);
    }) : null;
    var N = xs.length;

    // Fit populations are facet × group cells, matching panel statistics.
    // Records avoid collisions between literal labels and composite keys.
    var poolGroups = hasGroup ? gLevels : [null];
    var poolFacets = hasFacet ? fLevels : [null];
    var pool = [];
    for (var pf = 0; pf < poolFacets.length; pf++) for (var pg = 0; pg < poolGroups.length; pg++) {
      var key = poolGroups[pg], facet = poolFacets[pf], px = [], py = [], pidx = [];
      // PF05 (performance audit, Dec 2026): the range is kept in the loop
      // that collects the pool. Math.min.apply passed every x as an argument
      // and ran out of call stack on one tall series (150,000 points), so a
      // valid scatterplot failed before drawing unless it was grouped.
      var pxLo = Infinity, pxHi = -Infinity;
      for (i = 0; i < N; i++) {
        if (hasGroup && groups[i] !== key) continue;
        if (hasFacet && facets[i] !== facet) continue;
        px.push(xs[i]); py.push(ys2[i]); pidx.push(i);
        if (xs[i] < pxLo) pxLo = xs[i];   // every x here is finite (complete rows only)
        if (xs[i] > pxHi) pxHi = xs[i];
      }
      if (!px.length) continue;
      pool.push({ group: key, facet: facet, x: px, y: py, idx: pidx, n: px.length,
                  xLo: pxLo, xHi: pxHi, fit: S.linReg(px, py) });
    }
    var residualStds = new Array(N);
    for (i = 0; i < N; i++) residualStds[i] = null;
    for (var rk = 0; rk < pool.length; rk++) {
      var pe = pool[rk];
      if (!pe.fit || pe.n < 3) continue;
      var sd = S.sdSample(pe.fit.residuals);
      if (!isFinite(sd) || sd <= 0) continue;
      for (var q = 0; q < pe.idx.length; q++) residualStds[pe.idx[q]] = S.sigR(pe.fit.residuals[q] / sd);
    }

    // WF-04 (workflow audit, Dec 2026): "Label outliers with row number"
    // printed the point's position among the COMPLETE pairs (k3 + 1), so the
    // point on grid row 22 read 20 after two earlier missing values and 16
    // once a filter had hidden rows. The label is the grid's own row number:
    // the row in this table, mapped through the filter view to the full
    // table when one is active (sourceRows, set by the shell).
    var srcRows = Array.isArray(table.sourceRows) ? table.sourceRows : null;
    var xyPoints = {
      parallel: true,
      xs: xs.map(S.sigR),
      ys: ys2.map(S.sigR),
      rows: rowsIdx.map(function (idx) {
        var full = srcRows && typeof srcRows[idx] === "number" ? srcRows[idx] : idx;
        return full + 1;
      }),
      residual_stds: residualStds
    };
    if (gs) xyPoints.groups = groups;
    if (fs) xyPoints.facets = facets;

    // Fits (always computed; the widget gates drawing on xyShowFit/CI).
    // Resolving one of those flags means looking in three places in order:
    // the parsed chartSpec (where the engine actually writes them), the
    // option store's top level (old projects, and any caller that sets them
    // directly), then the template default. opts.spec is absent on the
    // thumbnail path, hence the guard.
    var specFlags = (opts && opts.spec) ? opts.spec : {};
    function specFlag(key) {
      if (typeof specFlags[key] === "boolean") return specFlags[key];
      if (typeof opts[key] === "boolean") return opts[key];
      return false;
    }
    // Unordered text categories plot by position; with three or more, a fit
    // or r would change with the level order, so neither is computed
    // (NJ-04; xyplotbuilder.b.R does the same). Two are a point-biserial.
    var xNominal = xv.levels.length > 0 &&
      ((table.types || {})[roles.xvar] === "nominal" || (table.types || {})[roles.xvar] === "factor");
    var yNominal = yv.levels.length > 0 &&
      ((table.types || {})[roles.yvar] === "nominal" || (table.types || {})[roles.yvar] === "factor");
    var catAxes = [];
    if (xNominal && xv.levels.length > 2) catAxes.push(roles.xvar + " (" + xv.levels.length + " categories)");
    if (yNominal && yv.levels.length > 2) catAxes.push(roles.yvar + " (" + yv.levels.length + " categories)");
    var fitType = opts.fitType || "linear";
    var ciLevel = (opts.ciLevel > 0 && opts.ciLevel < 1) ? opts.ciLevel : 0.95;
    var loessSpan = (opts.loessSpan > 0) ? opts.loessSpan : 0.75;
    var xyFits = [];
    // Why a cell has no fitted curve or no band (CR-09, the correlation
    // audit, Dec 2026): a quadratic on two different X values, or a band
    // with no residual degrees of freedom, used to vanish without a word.
    // Keyed by facet and group; the Stats table's row carries it.
    var fitNotes = {};
    function fitNoteKey(f, g) { return String(f) + "\u0000" + String(g); }
    var fitName = fitType === "poly3" ? "cubic" : fitType === "poly2" ? "quadratic"
                : fitType === "loess" ? "LOESS" : "straight-line";
    if (N >= 2) {
      var minN = (fitType === "loess" || fitType === "poly3") ? 4
               : (fitType === "poly2") ? 3 : 2;
      var nCoef = fitType === "poly3" ? 4 : fitType === "poly2" ? 3 : 2;
      for (var fg = 0; fg < pool.length; fg++) {
        var fe = pool[fg];
        if (!fe) continue;
        var kX = 0, seenX = {};
        for (var kq = 0; kq < fe.x.length; kq++)
          if (!seenX[fe.x[kq]]) { seenX[fe.x[kq]] = true; kX++; }
        var fNote = null;
        if (fitType === "loess") {
          if (fe.n < 4)
            fNote = { fit: "No LOESS curve: it needs at least 4 points, and this cell has " + fe.n + "." };
          else if (kX < 2)
            fNote = { fit: "No LOESS curve: every point in this cell has the same X." };
          else
            fNote = { band: "No confidence band: this app draws the LOESS curve only. In jamovi the band is computed in R." };
        } else if (kX < nCoef) {
          fNote = { fit: "No " + fitName + " fit: " + (fitType === "poly3" ? "a cubic curve" : fitType === "poly2" ? "a quadratic curve" : "a straight line") + " has " + nCoef +
                    " coefficients, so it needs at least " + nCoef + " distinct X values, and this cell has " + kX + "." };
        } else if (fe.n - nCoef < 1) {
          fNote = { band: "No confidence band: the " + fitName + " fit uses all " + fe.n +
                    " points for its " + nCoef + " coefficients, leaving no residual degrees of freedom; a band needs at least " +
                    (nCoef + 1) + " points." };
        }
        if (fNote) fitNotes[fitNoteKey(fe.facet, fe.group)] = fNote;
        if (fe.n < minN) continue;
        if (!(fe.xHi > fe.xLo)) continue;
        var xseq = [];
        for (var sP = 0; sP < 100; sP++)
          xseq.push(fe.xLo + (fe.xHi - fe.xLo) * sP / 99);
        var pts = null;
        if (fitType === "loess") pts = loessFitMemo(fe.x, fe.y, loessSpan, ciLevel, xseq);
        else {
          var deg = fitType === "poly3" ? 3 : fitType === "poly2" ? 2 : 1;
          pts = S.olsFit(fe.x, fe.y, deg, ciLevel, xseq);
        }
        if (!pts || pts.xs.length < 2) {
          var fk0 = fitNoteKey(fe.facet, fe.group);
          if (!fitNotes[fk0] || !fitNotes[fk0].fit)
            fitNotes[fk0] = { fit: "No " + fitName + " fit: the model could not be fitted to this cell's points (the X values are too close together for a stable fit)." };
          continue;
        }
        // LOESS ships the CURVE ONLY (Torry, Aug 10 2026). This local quadratic
        // smoother targets R's direct surface; Jamovi uses R's default
        // interpolated surface. The two conventions can produce different
        // curves. Neither this builder nor the preview invents a local band.
        // Jamovi supplies its own R interval using predict.loess residual df.
        // OLS bands are also omitted when the fitted model has no residual df.
        var fitPts = { parallel: true,
                       xs: pts.xs.map(S.sigR), ys: pts.ys.map(S.sigR) };
        if (fitType !== "loess" && pts.lwrs && pts.uprs) {
          fitPts.lwrs = pts.lwrs.map(S.sigR);
          fitPts.uprs = pts.uprs.map(S.sigR);
        }
        var fitEntry = { group: fe.group, fit_type: fitType, points: fitPts };
        if (hasFacet) fitEntry.facet = fe.facet;
        xyFits.push(fitEntry);
      }
    }

    // Correlation stats per facet x group cell (n >= 3).
    var corrType = opts.corrType || "pearson";
    var xyStats = [];
    var statFacets = hasFacet ? fLevels : [null];
    var statGroups = hasGroup ? gLevels : [null];
    for (var sf = 0; sf < statFacets.length; sf++) {
      for (var sg = 0; sg < statGroups.length; sg++) {
        var cx = [], cy = [];
        for (i = 0; i < N; i++) {
          if (hasFacet && facets[i] !== statFacets[sf]) continue;
          if (hasGroup && groups[i] !== statGroups[sg]) continue;
          cx.push(xs[i]); cy.push(ys2[i]);
        }
        if (cx.length < 3) continue;
        var ct = S.corrTest(cx, cy, corrType);
        // A constant variable leaves the correlation undefined, but the
        // cell keeps its row (CR-05, the correlation audit, Dec 2026):
        // 12 complete pairs with a flat Y used to drop the row, and the
        // table then asked for "at least 3 paired points", and a flat
        // group vanished from the table beside its drawn line. The row
        // says which variable is constant; a varying X still gets its
        // (flat) fitted line.
        var flatX = S.isConstant(cx), flatY = S.isConstant(cy);
        if (!ct && !(flatX || flatY)) continue;
        var entry = ct
            ? { n: cx.length, r: S.sigR(ct.r), p: S.sigR(ct.p), method: corrType }
            : { n: cx.length, r: null, p: null, method: corrType,
                flat: flatX && flatY ? "both" : (flatX ? "x" : "y") };
        // the exact p given the ties (CR-03): flagged, so the table says so
        if (ct && ct.exactTies) entry.pExactTies = true;
        var fNote2 = fitNotes[fitNoteKey(hasFacet ? statFacets[sf] : null, hasGroup ? statGroups[sg] : null)];
        if (fNote2 && fNote2.fit) entry.fitNote = fNote2.fit;
        if (fNote2 && fNote2.band) entry.bandNote = fNote2.band;
        var lr = S.linReg(cx, cy);
        if (lr) {
          entry.r2 = S.sigR(lr.r2);
          if (isFinite(lr.intercept) && isFinite(lr.slope)) {
            entry.intercept = S.sigR(lr.intercept);
            entry.slope = S.sigR(lr.slope);
          }
        }
        var pe2 = S.pearsonTest(cx, cy);
        if (pe2) { entry.pearsonR = S.sigR(pe2.r); entry.pearsonP = S.sigR(pe2.p); }
        var sp2 = S.spearmanTest(cx, cy);
        if (sp2) { entry.rho = S.sigR(sp2.r); entry.rhoP = S.sigR(sp2.p);
                   if (sp2.exactTies) entry.rhoPExactTies = true; }
        if (hasGroup) entry.group = statGroups[sg];
        if (hasFacet) entry.facet = statFacets[sf];
        xyStats.push(entry);
      }
    }

    // Confidence ellipses per group (n >= 3).
    var ellLevel = (opts.ellLevel > 0 && opts.ellLevel < 1) ? opts.ellLevel : 0.95;
    var xyEllipses = [];
    if (N >= 3) {
      var chi = S.qchisq2(ellLevel);
      for (var eg = 0; eg < pool.length; eg++) {
        var ee = pool[eg];
        if (!ee || ee.n < 3) continue;
        var cv = S.cov2(ee.x, ee.y);
        if (!cv) continue;
        var eig = S.eigen2(cv.sxx, cv.sxy, cv.syy);
        if (!isFinite(eig.values[0]) || !isFinite(eig.values[1]) ||
            eig.values[0] <= 0 || eig.values[1] <= 0) continue;
        var aScale = Math.sqrt(chi * eig.values[0]);
        var bScale = Math.sqrt(chi * eig.values[1]);
        var aVec = [aScale * eig.vectors[0][0], aScale * eig.vectors[0][1]];
        var bVec = [bScale * eig.vectors[1][0], bScale * eig.vectors[1][1]];
        var pts2 = [];
        for (var tI = 0; tI < 100; tI++) {
          var t = 2 * Math.PI * tI / 99;
          pts2.push({ x: S.sigR(cv.mx + Math.cos(t) * aVec[0] + Math.sin(t) * bVec[0]),
                      y: S.sigR(cv.my + Math.cos(t) * aVec[1] + Math.sin(t) * bVec[1]) });
        }
        var ent2 = { points: pts2 };
        if (hasGroup) ent2.group = ee.group;
        if (hasFacet) ent2.facet = ee.facet;
        xyEllipses.push(ent2);
      }
    }

    if (catAxes.length) { xyFits = []; xyStats = []; }
    var spec = opts.spec || {};
    return { channels: {
      xyPoints: xyPoints,
      xyFits: xyFits,
      xyStats: xyStats,
      xyEllipses: xyEllipses,
      xyXLevels: xv.levels,
      xyYLevels: yv.levels,
      xyXOrdinalHint: xv.ordHint === true,
      xyYOrdinalHint: yv.ordHint === true,
      // Unordered categoricals, for the fit-line-on-arbitrary-codes rule.
      xyXNominal: xNominal,
      xyYNominal: yNominal,
      groupCategories: gLevels,
      hasGroups: hasGroup,
      xLabel: titleFrom(spec, "xTitleOverride", "xTitle", roles.xvar),
      yLabel: titleFrom(spec, "yTitleOverride", "yTitle", roles.yvar),
      groupLabel: hasGroup
        ? titleFrom(spec, "groupTitleOverride", "groupTitle", roles.groupVar)
        : "",
      facetLabel: hasFacet ? roles.facetVar : "",
      xLabelDefault: roles.xvar,
      yLabelDefault: roles.yvar,
      groupLabelDefault: hasGroup ? roles.groupVar : "",
      facetLevels: fLevels,
      // t4-17 used to say "LOESS confidence band is approximate" here. There is
      // no longer a band to qualify, but the Confidence band control stays
      // tickable (it belongs to the shared engine, and it is correct for the
      // other fit types), so a user who ticks it on a loess chart would
      // otherwise watch nothing happen. Saying so is the whole fix: this note
      // rides missingNote, which the engine draws as a dismissible pill in the
      // app and NOT inside the figure, so it explains the absence on screen
      // without following the chart into an export.
      //
      // It reads the flags from opts.spec, which ps-shell.js attaches from the
      // parsed chartSpec immediately after calling optsFrom. The old gate read
      // st.xyShowFit / st.xyShowCI from the store's TOP LEVEL, where the
      // chartSpec consolidation means they never appear, so it could never
      // fire from the app's own UI - the reason the disclosure was silently
      // dead. Top level and template are kept as fallbacks for old projects.
      missingNote: [missingNoteFor(nMissing, nTotal),
        (!catAxes.length && fitType === "loess" && specFlag("xyShowFit")
         && (!xyFits.length || xyFits.length < pool.length))
          ? "LOESS unavailable for one or more panel/group cells: increase the span or supply more distinct x values"
          : "",
        (fitType === "loess" && xyFits.length
         && specFlag("xyShowFit") && specFlag("xyShowCI"))
          ? "LOESS is drawn without a confidence band"
          : "",
        catAxes.length
          ? "No fit line or correlation: " + catAxes.join(" and ") +
            (catAxes.length > 1 ? " have" : " has") +
            " no order, so a fit would depend on the order the categories happen to be in"
          : ""].filter(Boolean).join(" \u00b7 ")
    } };
  }

  // ================================================================ rm
  // Repeated Measures, the SIMPLE measures path (the factorial rm/rmCells
  // design is out of standalone v1 scope): wide measures + the singular
  // between-subjects factor; never faceted. Mirrors rmplotbuilder.b.R's
  // stat_for_cell incl. the Cousineau-Morey correction (Morey, 2008).
  function buildRM(table, roles, opts) {
    var measures = (roles.measures || []).filter(function (m) {
      return table.order.indexOf(m) !== -1;
    });
    if (!measures.length) return { error: "Assign at least one measure." };
    var gs = roles.betweenVar ? table.columns[roles.betweenVar] : null;
    // Punch list t3-44. buildRM was the only builder with no facet block, so
    // RM charts could never be paneled and the engine's mixed three-way ANOVA,
    // its across-panels compare scope and its per-panel brackets were all
    // unreachable. The encoding is Compare Groups': the panel level is folded
    // into bars[].x with FACET_SEP, which is what the engine splits on.
    var fs = roles.facetVar ? table.columns[roles.facetVar] : null;
    var nTotal = table.columns[measures[0]].length;
    var k = measures.length;
    var useWithin = opts.errorBarMethod === "within" && k >= 2;
    var morey = useWithin ? Math.sqrt(k / (k - 1)) : 1;

    var anyMissing = 0, i, j;
    for (i = 0; i < nTotal; i++) {
      var miss = false;
      for (j = 0; j < k; j++)
        if (!isFiniteNum(table.columns[measures[j]][i])) { miss = true; break; }
      if (!miss && gs && isMissing(gs[i])) miss = true;
      if (!miss && fs && isMissing(fs[i])) miss = true;
      if (miss) anyMissing++;
    }
    var missingNote = anyMissing > 0
      ? anyMissing + " of " + nTotal +
        " cases are missing at least one value (shown where measured)"
      : "";

    var allIdx = [];
    for (i = 0; i < nTotal; i++) allIdx.push(i);
    var gLevels = gs ? levelsOf(table, roles.betweenVar, allIdx) : [];
    // CFG-06 (configuration audit, Dec 2026): an ASSIGNED group or panel
    // role with no surviving level (a filter or exclusions removed every
    // labelled case) is not the same as no role. It used to fall back to the
    // ungrouped chart and pool every unlabelled case into it, so tightening
    // a filter by one row brought five people in. Assigned means every case
    // needs a level, and with no levels there is nothing to draw.
    var hasGroup = !!gs;
    var fLevels = fs ? levelsOf(table, roles.facetVar, allIdx) : [];
    var hasFacet = !!fs;
    function mkx(fl, m) { return hasFacet ? (fl + FACET_SEP + m) : m; }

    var bars = [];
    var fIter = hasFacet ? fLevels : [null];
    var gIter = hasGroup ? gLevels : [null];
    for (var f2 = 0; f2 < fIter.length; f2++) {
    var fl = fIter[f2];
    for (var g2 = 0; g2 < gIter.length; g2++) {
      var gl = gIter[g2];
      var rowsIdx = [];
      for (i = 0; i < nTotal; i++) {
        if (hasGroup && (isMissing(gs[i]) || String(gs[i]) !== gl)) continue;
        // A panel variable on Repeated Measures is BETWEEN subjects: each
        // case belongs to one panel, exactly like the group variable beside
        // it. So it narrows the cell rather than the occasion.
        if (hasFacet && (isMissing(fs[i]) || String(fs[i]) !== fl)) continue;
        rowsIdx.push(i);
      }
      if (!rowsIdx.length) continue;
      // subject x measure matrix (NaN = missing)
      var mat = rowsIdx.map(function (ri) {
        return measures.map(function (m) {
          var v = table.columns[m][ri];
          return isFiniteNum(v) ? v : NaN;
        });
      });
      var norm = mat, nComplete = 0;
      if (useWithin) {
        // Complete people only (inference audit DS-03, Dec 2026; Torry's
        // decision, "Complete people only"): the within-subject bars use the
        // people measured at every occasion in this cell, as the
        // repeated-measures ANOVA does. A person seen once used to count
        // as zero change, so with no complete pairs the bars came out
        // zero-width ([2, 2] and [4, 4]). The bar heights stay everyone's
        // means; fewer than two complete people leaves no within bar.
        var completeRow = mat.map(function (row) {
          for (var q0 = 0; q0 < k; q0++) if (!isFinite(row[q0])) return false;
          return true;
        });
        for (i = 0; i < mat.length; i++) if (completeRow[i]) nComplete++;
        // Cousineau-Morey normalises within the between-subjects CELL, and
        // with panels in play the cell is panel x group - which is what R's
        // rmplotbuilder.b.R does (its cell_mask is facet_mask & group_mask).
        // What makes that load-bearing is the ROW SET, not the grand mean:
        // adding a constant cannot change a standard deviation, so the whole
        // effect of getting the cell wrong is that the dispersion would be
        // measured over another panel's subjects as well as this one's.
        var gSum = 0, gN = 0;
        for (i = 0; i < mat.length; i++)
          if (completeRow[i])
            for (j = 0; j < k; j++) { gSum += mat[i][j]; gN++; }
        var grand = gN > 0 ? gSum / gN : 0;
        norm = mat.map(function (row, ri0) {
          if (!completeRow[ri0]) return row.map(function () { return NaN; });
          var s = 0;
          for (var q = 0; q < k; q++) s += row[q];
          var sm = s / k;
          return row.map(function (v) { return v - sm + grand; });
        });
      }
      for (j = 0; j < k; j++) {
        var raw = [], rowIds = [], caseIds = [];
        for (i = 0; i < mat.length; i++)
          if (isFinite(mat[i][j])) {
            raw.push(mat[i][j]);
            rowIds.push(rowsIdx[i] + 1);
            caseIds.push(table.caseIds && table.caseIds[rowsIdx[i]]
              ? table.caseIds[rowsIdx[i]] : String(rowsIdx[i] + 1));
          }
        var n = raw.length;
        if (!n) continue;
        var center = (opts.summaryFunc === "median") ? S.median(raw) : S.mean(raw);
        var err = 0;
        if (n >= 2 && opts.errorBarType !== "none" && opts.summaryFunc !== "median") {
          var nv = [];
          for (i = 0; i < norm.length; i++)
            if (isFinite(norm[i][j])) nv.push(norm[i][j]);
          if (nv.length >= 2) {
            var sd = S.sdSample(nv) * morey, se = sd / Math.sqrt(nv.length);
            // difference-adjusted rides ON TOP of the Cousineau-Morey
            // correction already in `se` - the two are orthogonal
            err = opts.errorBarType === "sd" ? sd
                : opts.errorBarType === "ci95" ? se * S.qt(0.975, nv.length - 1)
                : opts.errorBarType === "ci99" ? se * S.qt(0.995, nv.length - 1)
                : opts.errorBarType === "ci95c" ? se * S.qt(0.975, nv.length - 1) * Math.SQRT2
                : se;
          }
        }
        var barRM = { x: mkx(fl, measures[j]), group: hasGroup ? gl : null,
                    facet: hasFacet ? fl : null,
                    mean: S.sigR(center), se: S.sigR(err), n: n,
                    values: raw.map(S.sigR), rowIds: rowIds,
                    caseIds: caseIds,
                    sourceColumns: caseIds.map(function () {
                      return measures[j];
                    }) };
        // how many people the within-subject bar rests on (DS-03)
        if (useWithin) barRM.withinN = nComplete;
        bars.push(barRM);
      }
    }
    }

    var synthX = [];
    if (hasFacet) {
      for (var sf = 0; sf < fLevels.length; sf++)
        for (var sm2 = 0; sm2 < measures.length; sm2++)
          synthX.push(fLevels[sf] + FACET_SEP + measures[sm2]);
    } else synthX = measures.slice();

    var spec = opts.spec || {};
    return { channels: {
      bars: bars,
      xCategories: synthX,
      groupCategories: gLevels,
      hasGroups: hasGroup,
      xLabel: titleFrom(spec, "xTitleOverride", "xTitle", "Measure"),
      yLabel: titleFrom(spec, "yTitleOverride", "yTitle", ""),
      groupLabel: hasGroup
        ? titleFrom(spec, "groupTitleOverride", "groupTitle", roles.betweenVar)
        : "",
      xLabelDefault: "Measure",
      yLabelDefault: "",
      groupLabelDefault: hasGroup ? roles.betweenVar : "",
      // R's simple `measures` path ships an EMPTY facet label even when it
      // panels (rmplotbuilder.b.R sets facet_label_v <- ""), because the
      // occasions axis has no single source variable to name against. Matched
      // rather than improved on: parity with the module is the rule here.
      facetLabel: "",
      facetLevels: fLevels,
      facetSeparator: hasFacet ? FACET_SEP : "",
      missingNote: missingNote
    } };
  }

  // ================================================================ corr
  function buildCorr(table, roles, opts) {
    var vars = (roles.vars || []).filter(function (v) {
      return table.order.indexOf(v) !== -1;
    });
    if (vars.length < 2)
      return { error: "Assign at least two numeric variables." };
    var method = opts.corrMethod || "pearson";
    var cols = vars.map(function (v) {
      return table.columns[v].map(function (x) {
        return isFiniteNum(x) ? x : NaN;
      });
    });
    var nTotal = cols[0].length, i, j, r;

    var anyMissing = 0;
    for (r = 0; r < nTotal; r++) {
      for (i = 0; i < cols.length; i++)
        if (!isFinite(cols[i][r])) { anyMissing++; break; }
    }
    var missingNote = anyMissing > 0
      ? anyMissing + " of " + nTotal + " cases have missing values; each " +
        "correlation uses its pairwise complete cases (n varies by pair)"
      : "";

    var corrRaw = null;
    if (nTotal > 0 && cols.length * nTotal <= 200000)
      corrRaw = cols.map(function (cl) {
        return cl.map(function (v) { return isFinite(v) ? v : null; });
      });

    var cells = [];
    for (i = 0; i < vars.length; i++) {
      for (j = i; j < vars.length; j++) {
        if (i === j) {
          var nDiag = 0, dFirst = null, dVaries = false;
          for (r = 0; r < nTotal; r++) if (isFinite(cols[i][r])) {
            nDiag++;
            if (dFirst === null) dFirst = cols[i][r];
            else if (cols[i][r] !== dFirst) dVaries = true;
          }
          // CR-04 (the correlation audit, Dec 2026): a variable with no
          // variation has no self-correlation, so its diagonal is not 1
          cells.push(dVaries ? { a: vars[i], b: vars[j], r: 1, p: 0, n: nDiag }
                             : { a: vars[i], b: vars[j], r: null, p: null, n: nDiag, constant: true });
          continue;
        }
        var xs = [], ys = [];
        for (r = 0; r < nTotal; r++)
          if (isFinite(cols[i][r]) && isFinite(cols[j][r])) {
            xs.push(cols[i][r]); ys.push(cols[j][r]);
          }
        var entry = { a: vars[i], b: vars[j], n: xs.length };
        if (xs.length >= 3 && S.sdSample(xs) > 0 && S.sdSample(ys) > 0) {
          var ct = S.corrTest(xs, ys, method);
          if (ct && isFinite(ct.r)) {
            entry.r = S.sigR(ct.r);
            if (isFinite(ct.p)) entry.p = S.sigR(ct.p);
            if (ct.exactTies) entry.pExactTies = true;   // CR-03
          }
        }
        cells.push(entry);
      }
    }
    return { channels: {
      corrCells: cells,
      corrVars: vars,
      corrRaw: corrRaw,
      missingNote: missingNote
    } };
  }

  // ================================================================ likert
  function buildLikert(table, roles, opts) {
    var items = (roles.items || []).filter(function (v) {
      return table.order.indexOf(v) !== -1;
    });
    if (!items.length) return { error: "Assign at least one item." };
    var nTotal = table.columns[items[0]].length;
    var ciLevel = (opts.ciLevel > 0.5 && opts.ciLevel < 1) ? opts.ciLevel : 0.95;
    var spec = opts.spec || {};

    var cols = {}, raws = {}, lvAll = [], it, i;
    function storesNumbers(col) {
      var ty = table.types ? table.types[col] : null;
      return ty === "continuous" || ty === "numeric" ||
             (ty === "ordinal" && !!(table.numericish && table.numericish[col]));
    }
    for (var q = 0; q < items.length; q++) {
      it = items[q];
      var colv = table.columns[it], lv = [];
      if (!storesNumbers(it)) {
        lv = (table.levels && table.levels[it] ? table.levels[it] : []).map(String);
        cols[it] = colv.map(function (v) { return isMissing(v) ? null : String(v); });
      } else {
        var uniq = {};
        for (i = 0; i < colv.length; i++)
          if (isFiniteNum(colv[i])) uniq[colv[i]] = colv[i];
        // A numeric ordinal column keeps its DECLARED levels, used or not:
        // on a 1-5 scale nobody answered 1, rebuilding the scale from the
        // observed 2-5 reflected reversed items as 7 - x instead of 6 - x
        // (mean 4.33 instead of 3.33) and dropped the neutral middle
        // (Dec 2026 statistical audit, STAT-13). Inputs with no declared
        // scale keep the observed-only levels.
        var declared = (table.types && table.types[it] === "ordinal" &&
                        table.levels && Array.isArray(table.levels[it])) ? table.levels[it] : [];
        for (i = 0; i < declared.length; i++) {
          var dv = typeof declared[i] === "number" ? declared[i]
            : (String(declared[i]).trim() === "" ? NaN : Number(declared[i]));
          if (isFiniteNum(dv) && !Object.prototype.hasOwnProperty.call(uniq, dv)) uniq[dv] = dv;
        }
        var uv = Object.keys(uniq).map(function (s) { return uniq[s]; });
        uv.sort(function (a, b) { return a - b; });
        lv = uv.map(String);
        cols[it] = colv.map(function (v) {
          return isFiniteNum(v) ? String(v) : null;
        });
        raws[it] = colv.map(function (v) { return isFiniteNum(v) ? v : NaN; });
      }
      for (i = 0; i < lv.length; i++)
        if (lvAll.indexOf(lv[i]) === -1) lvAll.push(lv[i]);
    }
    // Each item's own levels are sorted numerically above, but the UNION was
    // appended in ITEM order - so a response level used only by a later item
    // landed at the end of the shared scale. On a 1-5 battery whose first item
    // never scores 1, the master scale came out 2,3,4,5,1 and the diverging
    // stack drew "strongly disagree" on the agree side. Found while building
    // the punch list 20 examples; it affects any numeric-coded battery where
    // the first item does not happen to span the whole scale, which is the
    // common case. Documented intent is "numeric ascending" for numeric-coded
    // items; a mixed or factor battery keeps first-seen order, since sorting
    // response TEXT alphabetically would be worse than the order it arrived in.
    var allNumeric = items.length > 0;
    for (i = 0; i < items.length; i++)
      if (!storesNumbers(items[i])) { allNumeric = false; break; }
    if (allNumeric)
      lvAll.sort(function (a, b) { return Number(a) - Number(b); });

    var anyMissing = 0;
    for (i = 0; i < nTotal; i++)
      for (var q2 = 0; q2 < items.length; q2++)
        if (cols[items[q2]][i] == null) { anyMissing++; break; }
    var missingNote = anyMissing > 0
      ? anyMissing + " of " + nTotal +
        " respondents skipped at least one item (item ns vary)"
      : "";

    if (lvAll.length < 2)
      return { error: "The selected items have fewer than 2 distinct " +
                      "response levels - there is nothing to stack.",
               fix: { kind: "roles" } };
    var continuous = false;
    if (lvAll.length > 25) {
      var nonnum = items.filter(function (x) { return !storesNumbers(x); });
      if (nonnum.length > 0)
        return { error: "These items have " + lvAll.length + " distinct values - " +
                        "Likert items need a small shared response scale " +
                        "(typically 3-11 levels), and <strong>" + esc(nonnum[0]) +
                        "</strong> is not numeric, so item means cannot be " +
                        "computed either. Categorical variables with many " +
                        "levels belong in the Frequencies analysis.",
                 fix: { kind: "module", to: "freqplotbuilder",
                        col: nonnum[0] } };
      continuous = true;
    }

    // Numeric response codes (Nov 2026, the statistical review): when every
    // response level is a number, in ascending order, item means, their
    // intervals and alpha are computed on those numbers, not on positions
    // 1..k (items coded 0 to 4 printed every mean one too high). Text levels
    // keep the 1..k coding. Mirrors R/likertplotbuilder.b.R.
    var lvCodes = lvAll.map(function (s) {
      return String(s).trim() === "" ? NaN : Number(s);
    });
    var numericCodes = !continuous && lvCodes.length >= 2;
    for (i = 0; numericCodes && i < lvCodes.length; i++)
      if (!isFinite(lvCodes[i]) || (i > 0 && !(lvCodes[i] > lvCodes[i - 1])))
        numericCodes = false;

    // Reverse scoring on numbers reflects around the ends of the scale
    // (lowest + highest - x): that is what the means and alpha use. The
    // chart and its legend mirror a response across the LEVELS instead,
    // which is the same thing only when every reflected code is a level.
    // With a gap (answers 1, 2 and 5 but no 3 or 4) a reversed 2 stayed
    // at 2 in the bars while the mean counted it as 4 (Dec 2026 outside
    // review, issue 05). So when any item is reverse-scored, the reflected
    // codes join the scale as empty levels: the levels are then symmetric,
    // the mirror and the reflection agree, and raw counts are untouched.
    // Mirrors R/likertplotbuilder.b.R.
    var revForScale = spec.likertReverseItems == null ? []
      : (Array.isArray(spec.likertReverseItems)
        ? spec.likertReverseItems : [spec.likertReverseItems]).map(String);
    var anyRevItem = items.some(function (x) {
      return revForScale.indexOf(String(x)) !== -1;
    });
    if (numericCodes && anyRevItem) {
      var reflAll = lvCodes[0] + lvCodes[lvCodes.length - 1];
      var addLv = [], addCode = [];
      // "Same code" at the scale's own precision: a fixed 1e-9 merged every
      // reflected code of a scale coded in 1e-11 steps into an existing
      // level, so reversed answers stayed put in the bars (Dec 2026
      // statistical audit, STAT-15).
      // SV-02 (inference audit, Dec 2026): 1e-9 of the largest code merged
      // 1000000003 into 1000000002 on a scale offset by a billion. Match
      // within a millionth of the smallest gap between codes, or the
      // rounding the codes' magnitude carries.
      var codeGap = Infinity, codeBig = 0;
      for (i = 0; i < lvCodes.length; i++) {
        if (Math.abs(lvCodes[i]) > codeBig) codeBig = Math.abs(lvCodes[i]);
        if (i > 0 && lvCodes[i] - lvCodes[i - 1] < codeGap) codeGap = lvCodes[i] - lvCodes[i - 1];
      }
      var codeTol = Math.max(8 * 2.220446049250313e-16 * codeBig, isFinite(codeGap) ? 1e-6 * codeGap : 0);
      for (i = 0; i < lvCodes.length; i++) {
        var rc = +(reflAll - lvCodes[i]).toPrecision(15);
        var have = false;
        for (var hc = 0; hc < lvCodes.length && !have; hc++)
          if (Math.abs(lvCodes[hc] - rc) <= codeTol) have = true;
        for (hc = 0; hc < addCode.length && !have; hc++)
          if (Math.abs(addCode[hc] - rc) <= codeTol) have = true;
        if (!have) { addCode.push(rc); addLv.push(String(rc)); }
      }
      if (addCode.length) {
        var merged = lvAll.map(function (s, j) { return { s: s, c: lvCodes[j] }; })
          .concat(addLv.map(function (s, j) { return { s: s, c: addCode[j] }; }));
        merged.sort(function (a, b) { return a.c - b.c; });
        lvAll = merged.map(function (m) { return m.s; });
        lvCodes = merged.map(function (m) { return m.c; });
      }
    }

    // A continuous battery reverses a marked item around the lowest and
    // highest values observed anywhere in the battery (regression audit
    // SV-01, Dec 2026; Torry's decision): x becomes lowest + highest - x,
    // as a shared scale reflects around its two ends. Alpha uses the
    // reversed values; means ship raw with each item's own min and max,
    // and the widget reflects them at draw time, as it does for codes.
    var contLo = Infinity, contHi = -Infinity;
    if (continuous)
      for (var qr = 0; qr < items.length; qr++)
        for (i = 0; i < nTotal; i++) {
          var vrr = raws[items[qr]] ? raws[items[qr]][i] : NaN;
          if (isFinite(vrr)) { if (vrr < contLo) contLo = vrr; if (vrr > contHi) contHi = vrr; }
        }
    var contRefl = isFinite(contLo) && isFinite(contHi) ? contLo + contHi : NaN;
    var cells = [], means = [];
    for (var q3 = 0; q3 < items.length; q3++) {
      it = items[q3];
      if (continuous) {
        var vr = [];
        for (i = 0; i < nTotal; i++)
          if (raws[it] && isFinite(raws[it][i])) vr.push(raws[it][i]);
        var me = { item: it, n: vr.length };
        if (vr.length >= 1) {
          var mv = S.mean(vr);
          me.mean = S.sigR(mv);
          var vMin = vr[0], vMax = vr[0];
          for (var vq = 1; vq < vr.length; vq++) {
            if (vr[vq] < vMin) vMin = vr[vq];
            if (vr[vq] > vMax) vMax = vr[vq];
          }
          me.min = vMin; me.max = vMax;
          if (vr.length >= 2) {
            var seC = S.sdSample(vr) / Math.sqrt(vr.length);
            if (isFinite(seC)) me.se = S.sigR(seC);
            var halfC = seC * S.qt(0.5 + ciLevel / 2, vr.length - 1);
            if (isFinite(halfC)) {
              me.lo = S.sigR(mv - halfC);
              me.hi = S.sigR(mv + halfC);
            }
          }
        }
        means.push(me);
        continue;
      }
      var obs = [];
      for (i = 0; i < nTotal; i++)
        if (cols[it][i] != null) obs.push(cols[it][i]);
      var nIt = obs.length;
      for (var li = 0; li < lvAll.length; li++) {
        var nCell = 0;
        for (i = 0; i < obs.length; i++) if (obs[i] === lvAll[li]) nCell++;
        if (nCell === 0 && nIt > 0) continue;
        cells.push({ item: it, level: lvAll[li], n: nCell,
                     pct: S.sigR(nIt > 0 ? 100 * nCell / nIt : 0) });
      }
      var m2 = { item: it, n: nIt };
      if (nIt >= 1) {
        var code = obs.map(function (o) {
          var pos = lvAll.indexOf(o) + 1;
          return numericCodes ? lvCodes[pos - 1] : pos;
        });
        var mv2 = S.mean(code);
        m2.mean = S.sigR(mv2);
        if (nIt >= 2) {
          var se2 = S.sdSample(code) / Math.sqrt(nIt);
          if (isFinite(se2)) m2.se = S.sigR(se2);
          var half2 = se2 * S.qt(0.5 + ciLevel / 2, nIt - 1);
          if (isFinite(half2)) {
            m2.lo = S.sigR(mv2 - half2);
            m2.hi = S.sigR(mv2 + half2);
          }
        }
      }
      means.push(m2);
    }

    // Cronbach's alpha (listwise complete, reverse items reflected).
    var alpha = null;
    if (items.length >= 2) {
      var revSet = [];
      if (spec.likertReverseItems) {
        var rv = spec.likertReverseItems;
        revSet = Array.isArray(rv) ? rv.map(String) : [String(rv)];
      }
      var kLv = lvAll.length;
      var reflSum = numericCodes ? lvCodes[0] + lvCodes[kLv - 1] : kLv + 1;
      var rowsM = [];
      for (i = 0; i < nTotal; i++) {
        var row = [], okRow = true;
        for (var q4 = 0; q4 < items.length; q4++) {
          it = items[q4];
          var val;
          if (continuous) {
            val = raws[it] ? raws[it][i] : NaN;
            if (revSet.indexOf(it) !== -1 && isFinite(val)) val = contRefl - val;
          } else {
            var o2 = cols[it][i];
            val = o2 == null ? NaN : lvAll.indexOf(o2) + 1;
            if (numericCodes && isFinite(val)) val = lvCodes[val - 1];
            if (revSet.indexOf(it) !== -1 && isFinite(val)) val = reflSum - val;
          }
          if (!isFinite(val)) { okRow = false; break; }
          row.push(val);
        }
        if (okRow) rowsM.push(row);
      }
      if (rowsM.length < 3) {
        alpha = { reason: "fewer-rows", k: items.length, n: rowsM.length };
      } else {
        var sums = rowsM.map(function (row) {
          return row.reduce(function (a, x) { return a + x; }, 0);
        });
        var vt = Math.pow(S.sdSample(sums), 2), vi = 0;
        for (var q5 = 0; q5 < items.length; q5++)
          vi += Math.pow(S.sdSample(rowsM.map(function (row) { return row[q5]; })), 2);
        // Alpha divides by the total-score variance. When every respondent
        // has the same total it is zero, but 0.1 + 0.2 and 0 + 0.3 differ
        // in binary by one rounding step and alpha came out -3.57e31 (Dec
        // 2026 statistical audit, STAT-14). Treat a spread no bigger than
        // the rounding a row sum can carry (k steps of the largest score)
        // as none; real variation in small units is far above that.
        var bigAbs = 0;
        for (var rr = 0; rr < rowsM.length; rr++)
          for (var cc2 = 0; cc2 < rowsM[rr].length; cc2++)
            if (Math.abs(rowsM[rr][cc2]) > bigAbs) bigAbs = Math.abs(rowsM[rr][cc2]);
        var sumNoise = 4 * items.length * 2.220446049250313e-16 * bigAbs;
        if (!(Math.sqrt(vt) > sumNoise)) {
          alpha = { reason: "constant-total", k: items.length, n: rowsM.length };
        } else if (isFinite(vt) && vt > 0 && isFinite(vi)) {
          var kk = items.length;
          alpha = { alpha: S.sigR((kk / (kk - 1)) * (1 - vi / vt)),
                    k: kk, n: rowsM.length };
          // Each item against the sum of the others, on the same scored
          // rows: a negative value marks an item that runs against the
          // rest. Mirrors R/likertplotbuilder.b.R.
          alpha.itemRest = items.map(function (itName, j) {
            var xs = rowsM.map(function (row) { return row[j]; });
            var rs = rowsM.map(function (row, ri) { return sums[ri] - row[j]; });
            var mxI = S.mean(xs), mrI = S.mean(rs), sxx = 0, srr = 0, sxr = 0;
            for (var ri2 = 0; ri2 < xs.length; ri2++) {
              var dxI = xs[ri2] - mxI, drI = rs[ri2] - mrI;
              sxx += dxI * dxI; srr += drI * drI; sxr += dxI * drI;
            }
            var rI = (sxx > 0 && srr > 0) ? sxr / Math.sqrt(sxx * srr) : NaN;
            return isFinite(rI) ? { item: itName, r: S.sigR(rI) } : { item: itName };
          });
        }
      }
    }

    // Which items this alpha reflected (REP-04, Dec 2026 replication
    // audit): the engine compares it with the reversal the chart now shows,
    // so after any change of scoring, an undo and a redo included, the old
    // alpha and its warning are held back until this one arrives.
    if (alpha && typeof alpha === "object") {
      var revNow = spec.likertReverseItems == null ? []
        : (Array.isArray(spec.likertReverseItems) ? spec.likertReverseItems
                                                  : [spec.likertReverseItems]).map(String);
      // A continuous battery (more than 25 distinct values) reverses its
      // marked items around the battery's observed range (SV-01: the
      // inference audit found B listed here while its raw values fed
      // alpha; the regression audit asked for the reversal itself), and
      // says which range it used.
      var revMarked = items.map(String).filter(function (x) {
        return revNow.indexOf(x) !== -1;
      });
      alpha.scoredReversed = revMarked;
      if (continuous && revMarked.length && isFinite(contRefl))
        alpha.reflectRange = [contLo, contHi];
    }
    var ch = {
      likertItems: items.slice(),
      // Each item's answers as a short key (post-fix audit F3): a renamed
      // item keeps its key, a different column put in its place does not,
      // so a reverse mark follows only a genuine rename. Same sums as
      // gb_item_keys in R/utils.R; keys are only compared within a host.
      likertItemKeys: items.map(function (x) { return itemKey(cols[x]); }),
      likertLevels: continuous ? [] : lvAll,
      likertCells: continuous ? [] : cells,
      likertMeans: means,
      likertAlpha: alpha,
      likertContinuous: continuous,
      // always written (null when the responses are not numbers), so a
      // value from the template can never stand in for a text battery
      likertCodes: numericCodes ? lvCodes : null,
      missingNote: missingNote
    };
    if (continuous) {
      // The continuous branch FORCES the means-only type (b.R parity).
      ch.graphType = "likertmeans";
      ch.graphTypeChoices = [{ name: "likertmeans", label: "Means" }];
    }
    return { channels: ch };
  }

  // ================================================================ registry
  // Role defs mirror each module's u.yaml supplier. Each role declares
  // the measure types it ACCEPTS (the jamovi permitted-types model):
  // category slots take nominal/ordinal, value slots take continuous
  // plus numeric ordinal, likert items take all three; ID never plots.
  var MODULES = {
    plotbuilder: {
      label: "Compare Groups",
      build: buildCG,
      roles: [
        { key: "xvar", label: "X (categories)", accepts: ["nominal", "ordinal"], required: true },
        { key: "yvar", label: "Y (values)", accepts: ["continuous", "ordinal"], required: true },
        { key: "groupVar", label: "Group By", accepts: ["nominal", "ordinal"], required: false },
        { key: "facetVar", label: "Panels", accepts: ["nominal", "ordinal"], required: false },
        { key: "markVar", label: "Data points", accepts: ["nominal", "ordinal"], required: false }
      ],
      optsFrom: function (st, tpl) {
        return {
          summaryFunc: typeof st.summaryFunc === "string" ? st.summaryFunc : tpl.summaryFunc,
          errorBarType: typeof st.errorBarType === "string" ? st.errorBarType : tpl.errorBarType
        };
      }
    },
    distplotbuilder: {
      label: "Distribution",
      build: buildDist,
      roles: [
        { key: "var", label: "Variable", accepts: ["continuous", "ordinal"], required: true },
        { key: "groupVar", label: "Group By", accepts: ["nominal", "ordinal"], required: false },
        { key: "facetVar", label: "Panels", accepts: ["nominal", "ordinal"], required: false }
      ],
      optsFrom: function (st, tpl) {
        return {
          graphType: typeof st.graphType === "string" ? st.graphType : tpl.graphType,
          histStat: typeof st.histStat === "string" ? st.histStat : tpl.histStat,
          summaryFunc: typeof st.summaryFunc === "string" ? st.summaryFunc : tpl.summaryFunc,
          errorBarType: typeof st.errorBarType === "string" ? st.errorBarType : tpl.errorBarType
        };
      }
    },
    freqplotbuilder: {
      label: "Frequencies",
      build: buildFreq,
      roles: [
        { key: "var", label: "Variable", accepts: ["nominal", "ordinal"], required: true },
        { key: "groupVar", label: "Group By", accepts: ["nominal", "ordinal"], required: false },
        { key: "facetVar", label: "Panels", accepts: ["nominal", "ordinal"], required: false }
      ],
      optsFrom: function (st, tpl) {
        return {
          graphType: typeof st.graphType === "string" ? st.graphType : tpl.graphType,
          freqStat: typeof st.freqStat === "string" ? st.freqStat : tpl.freqStat,
          freqPosition: typeof st.freqPosition === "string" ? st.freqPosition : tpl.freqPosition
        };
      }
    },
    rmplotbuilder: {
      label: "Repeated Measures",
      build: buildRM,
      roles: [
        { key: "measures", label: "Measures", accepts: ["continuous", "ordinal"],
          required: true, multi: true },
        { key: "betweenVar", label: "Between Groups",
          accepts: ["nominal", "ordinal"], required: false },
        // t3-44: the panels role RM never had.
        { key: "facetVar", label: "Panels",
          accepts: ["nominal", "ordinal"], required: false }
      ],
      optsFrom: function (st, tpl) {
        return {
          summaryFunc: typeof st.summaryFunc === "string" ? st.summaryFunc : tpl.summaryFunc,
          errorBarType: typeof st.errorBarType === "string" ? st.errorBarType : tpl.errorBarType,
          errorBarMethod: typeof st.errorBarMethod === "string" ? st.errorBarMethod : tpl.errorBarMethod
        };
      }
    },
    corrplotbuilder: {
      label: "Correlation Matrix",
      build: buildCorr,
      roles: [
        { key: "vars", label: "Variables", accepts: ["continuous", "ordinal"],
          required: true, multi: true, min: 2 }
      ],
      optsFrom: function (st, tpl) {
        return {
          corrMethod: typeof st.corrMethod === "string" ? st.corrMethod : tpl.corrMethod
        };
      }
    },
    likertplotbuilder: {
      label: "Likert / Survey",
      build: buildLikert,
      roles: [
        { key: "items", label: "Items",
          accepts: ["nominal", "ordinal", "continuous"], required: true,
          multi: true }
      ],
      optsFrom: function (st, tpl) {
        return {
          ciLevel: typeof st.likertCiLevel === "number" ? st.likertCiLevel : tpl.likertCiLevel
        };
      }
    },
    xyplotbuilder: {
      label: "Scatter",
      build: buildXY,
      roles: [
        // Text-labelled categoricals belong here (Torry, Aug 2026). The
        // engine has always plotted factor axes by level code and ships
        // their names for the ticks, jamovi's own roles permit factor,
        // and jitter is what makes such an axis readable - a scatter of
        // two dichotomies is a phi coefficient, which nothing else
        // draws, and a dichotomy against a continuous variable is a
        // point-biserial. Only the standalone was refusing them, so a
        // yes/no column could not be dropped at all while its 0/1
        // twin could.
        // accepts = what may be DROPPED (jamovi's permitted), prefers =
        // what the role is FOR (jamovi's suggested). Opening the roles to
        // categoricals otherwise cost the one-candidate suggestion chip,
        // which only appears when exactly one unassigned variable fits:
        // once everything fits, nothing is ever the only candidate.
        { key: "xvar", label: "X", accepts: ["continuous", "ordinal", "nominal"],
          prefers: ["continuous", "ordinal"], required: true },
        { key: "yvar", label: "Y", accepts: ["continuous", "ordinal", "nominal"],
          prefers: ["continuous", "ordinal"], required: true },
        { key: "groupVar", label: "Group By", accepts: ["nominal", "ordinal"], required: false },
        { key: "facetVar", label: "Panels", accepts: ["nominal", "ordinal"], required: false }
      ],
      optsFrom: function (st, tpl) {
        return {
          fitType: typeof st.xyFitType === "string" ? st.xyFitType : tpl.xyFitType,
          loessSpan: typeof st.xyLoessSpan === "number" ? st.xyLoessSpan : tpl.xyLoessSpan,
          ciLevel: typeof st.xyCILevel === "number" ? st.xyCILevel : tpl.xyCILevel,
          ellLevel: typeof st.xyEllipseLevel === "number" ? st.xyEllipseLevel : tpl.xyEllipseLevel,
          corrType: typeof st.xyStatsCorrType === "string" ? st.xyStatsCorrType : tpl.xyStatsCorrType,
          // Passed through under the OPTION's own names, not renamed to
          // showFit / showCI as they were for t4-17. buildXY's specFlag()
          // prefers the parsed chartSpec, which is where the engine writes
          // them today; these are the fallback for a project saved before the
          // chartSpec consolidation, when they lived at the top level. Reading
          // ONLY here is what made the old disclosure permanently dead.
          xyShowFit: typeof st.xyShowFit === "boolean" ? st.xyShowFit : undefined,
          xyShowCI: typeof st.xyShowCI === "boolean" ? st.xyShowCI : undefined
        };
      }
    }
  };

  return { FACET_SEP: FACET_SEP, MODULES: MODULES, isMissing: isMissing,
           levelsOf: levelsOf, buildCG: buildCG, buildDist: buildDist,
           buildFreq: buildFreq, buildXY: buildXY, buildRM: buildRM,
           buildCorr: buildCorr, buildLikert: buildLikert };
})();
