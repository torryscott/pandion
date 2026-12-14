// Pandion Plots standalone - numeric core (R-parity stat mirrors).
// Everything here mirrors the R functions the jamovi .b.R files call, at
// full double precision (R payloads serialize with digits = I(17)).
// Ported/adapted where noted from graphbuilder2.js's own client mirrors
// (which are R-parity-verified in the repo's probe fleet).
// Keep this file ASCII (escapes only) and never persist _-prefixed keys.

window.PSStat = (function () {
  "use strict";

  function sigR(x) {
    // Legacy public helper: payload numbers now retain the original double.
    // Formatting belongs in labels, never in observations or intermediates.
    return x;
  }
  // Neumaier compensated sum: the same total in any order for data whose
  // large terms cancel (inference audit DS-04, Dec 2026).
  function _compSum(v, scale) {
    var s = 0, c = 0, t, x;
    for (var i = 0; i < v.length; i++) {
      x = scale ? v[i] / scale : v[i];
      t = s + x;
      c += (Math.abs(s) >= Math.abs(x)) ? (s - t) + x : (x - t) + s;
      s = t;
    }
    return isFinite(s) ? s + c : s;
  }
  function mean(v) {
    var same = true;
    for (var i = 0; i < v.length; i++) if (v[i] !== v[0]) { same = false; break; }
    // Identical observations have this exact mean, independent of sample n.
    if (v.length && same) return v[0];
    // DS-04: 1e16, 1, 1, 1, -1e16 summed left to right lost the three ones
    // (mean 0; .6 in the other row order). Compensated sum, then one
    // refinement on the exact deviations (TwoSum), as R's mean() does in
    // long double.
    var s = _compSum(v);
    // A sum past the largest double from finite scores (V-02): average the
    // scaled scores instead. Ordinary data never take this branch.
    if (!isFinite(s) && v.length) {
      var pre = _preScale(v);
      if (pre !== 1) {
        var s2 = _compSum(v, pre);
        if (isFinite(s2)) return (s2 / v.length) * pre;
      }
      return s / v.length;
    }
    var m = s / v.length, rs = 0, rc = 0;
    var add = function (y) {
      var t = rs + y;
      rc += (Math.abs(rs) >= Math.abs(y)) ? (rs - t) + y : (y - t) + rs;
      rs = t;
    };
    for (var j = 0; j < v.length; j++) {
      var x = v[j], d = x - m, bv = d - x;
      add(d); add((x - (d - bv)) + (-m - bv));
    }
    var r = m + (rs + rc) / v.length;
    return isFinite(r) ? r : m;
  }
  // DS-05: the midpoint of the two middle values without overflow (four
  // copies of 1e308 have median 1e308; (a + b) / 2 was Infinity).
  function _mid(a, b) {
    if (a === b) return a;
    var s = (a + b) / 2;
    return isFinite(s) ? s : a / 2 + b / 2;
  }
  function median(v) {
    var s = v.slice().sort(function (a, b) { return a - b; });
    var n = s.length;
    return (n % 2) ? s[(n - 1) / 2] : _mid(s[n / 2 - 1], s[n / 2]);
  }
  // The most frequent value, jamovi's Descriptives convention: when several
  // values share the highest count the smallest is reported, and the caller
  // is told how many tied (Sep 19 2026, Torry's Mode item). Returns null on
  // an empty vector. A vector of all-distinct values has every value tied,
  // which the caller may want to say rather than print a meaningless mode.
  function mode(v) {
    var counts = {}, order = [], i, k;
    for (i = 0; i < v.length; i++) {
      k = String(v[i]);
      if (!Object.prototype.hasOwnProperty.call(counts, k)) { counts[k] = 0; order.push(v[i]); }
      counts[k]++;
    }
    if (!order.length) return null;
    var best = 0, ties = [];
    for (i = 0; i < order.length; i++) {
      var c = counts[String(order[i])];
      if (c > best) { best = c; ties = [order[i]]; }
      else if (c === best) ties.push(order[i]);
    }
    ties.sort(function (a, b) { return a - b; });
    return { value: ties[0], count: best, ties: ties.length, distinct: order.length };
  }
  // Deviations from the mean, measured from an observation in the sample
  // (Dec 2026 statistical audit, STAT-04/06). Subtracting a nearby
  // observation first is exact for values that share an exponent, so a
  // change of origin (adding 2^30, say) no longer moves the mean's rounding
  // error into every deviation; the second pass refines the mean the way R's
  // mean() does. Returns { d: deviations, m: mean, scale: max |d| }.
  //
  // Values near the top of the double range are first divided by a power
  // of two, pre (V-02, post-fix review, Dec 2026): at 6 x 2^1021 the
  // difference between a negative and a positive score overflowed to
  // Infinity. d and scale are then in units of pre (a deviation is
  // d[i] * pre); ordinary data have pre = 1 and the same bits as before.
  function _preScale(v) {
    var big = 0;
    for (var i = 0; i < v.length; i++) {
      var a = Math.abs(v[i]);
      if (a > big && isFinite(a)) big = a;
    }
    if (!(big > 9.6e288)) return 1;   // about 2^960
    return Math.pow(2, Math.min(1023, Math.floor(Math.log(big) / Math.LN2)));
  }
  function _centered(v) {
    var n = v.length, pre = _preScale(v), s = 0, i, d = new Array(n);
    var o = v[0] / pre;
    for (i = 0; i < n; i++) { d[i] = v[i] / pre - o; s += d[i]; }
    var md = s / n, corr = 0;
    for (i = 0; i < n; i++) corr += d[i] - md;
    md += corr / n;
    var scale = 0;
    for (i = 0; i < n; i++) {
      d[i] -= md;
      if (Math.abs(d[i]) > scale) scale = Math.abs(d[i]);
    }
    return { d: d, m: (o + md) * pre, scale: scale, pre: pre };
  }
  // True when every value is the same: no spread, so no correlation, shape
  // statistic or normality test exists (R gives NA or stops).
  function isConstant(v) {
    for (var i = 1; i < v.length; i++) if (v[i] !== v[0]) return false;
    return true;
  }
  function sdSample(v) {
    var n = v.length;
    if (n < 2) return NaN;
    if (isConstant(v)) return 0;
    var c = _centered(v), ss = 0;
    if (!(c.scale > 0)) return 0;
    // Sum the squares of deviations scaled to at most 1, so huge or tiny
    // units neither overflow nor underflow.
    for (var i = 0; i < n; i++) { var q = c.d[i] / c.scale; ss += q * q; }
    return c.scale * Math.sqrt(ss / (n - 1)) * c.pre;
  }

  // ---- gamma / beta machinery (Lanczos + Lentz continued fractions) ----
  // log Gamma(x), x > 0, to about 1e-15 relative: Stirling's series once
  // x >= 15, shifted up by the recurrence below that. The six-term Lanczos
  // form used before is good to ~2e-10, which put chi-square tails at 500 df
  // on the wrong side of .05 (Dec 2026 statistical audit, STAT-11).
  function logGamma(x) {
    var shift = 0;
    while (x < 15) { shift += Math.log(x); x += 1; }
    var x2 = 1 / (x * x);
    return (x - 0.5) * Math.log(x) - x + 0.91893853320467274178 +
      (1 / 12 - x2 * (1 / 360 - x2 * (1 / 1260 - x2 * (1 / 1680 - x2 / 1188)))) / x -
      shift;
  }
  function betaCf(a, b, x) {
    var MAXIT = 300, EPS = 3e-14, FPMIN = 1e-300;
    var qab = a + b, qap = a + 1, qam = a - 1;
    var c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    d = 1 / d;
    var h = d;
    for (var m = 1; m <= MAXIT; m++) {
      var m2 = 2 * m;
      var aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d;
      var del = d * c; h *= del;
      if (Math.abs(del - 1) < EPS) break;
    }
    return h;
  }
  function betaInc(a, b, x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    var bt = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) +
                      a * Math.log(x) + b * Math.log(1 - x));
    if (x < (a + 1) / (a + b + 2)) return bt * betaCf(a, b, x) / a;
    return 1 - bt * betaCf(b, a, 1 - x) / b;
  }

  // Regularized incomplete gamma P/Q for the chi-square distribution.
  function gammaSer(a, x) {
    var ap = a, sum = 1 / a, del = sum;
    for (var i = 0; i < 500; i++) {
      ap += 1; del *= x / ap; sum += del;
      if (Math.abs(del) < Math.abs(sum) * 1e-16) break;
    }
    return sum * Math.exp(-x + a * Math.log(x) - logGamma(a));
  }
  function gammaCf(a, x) {
    var FPMIN = 1e-300, b = x + 1 - a, c = 1 / FPMIN, d = 1 / b, h = d;
    for (var i = 1; i <= 500; i++) {
      var an = -i * (i - a);
      b += 2;
      d = an * d + b; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = b + an / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d;
      var del = d * c; h *= del;
      if (Math.abs(del - 1) < 3e-14) break;
    }
    return Math.exp(-x + a * Math.log(x) - logGamma(a)) * h;
  }
  function gammaQ(a, x) {           // upper regularized (chi-sq survival)
    if (x < 0 || a <= 0) return NaN;
    if (x === 0) return 1;
    if (x < a + 1) return 1 - gammaSer(a, x);
    return gammaCf(a, x);
  }
  // R pchisq(x, df, lower.tail = FALSE)
  function chisqUpperP(x, df) { return gammaQ(df / 2, x / 2); }
  // qchisq(p, 2) has the closed form -2 log(1 - p).
  function qchisq2(p) { return -2 * Math.log(1 - p); }

  // ---- t distribution ----
  function tCdf(t, df) {
    var ib = betaInc(df / 2, 0.5, df / (df + t * t));
    return t >= 0 ? 1 - ib / 2 : ib / 2;
  }

  // ---- qnorm: Wichura's AS 241, the algorithm R's qnorm uses --------------
  // Needed by Shapiro-Wilk for the expected normal order statistics. Verified
  // against R across the full range before it shipped.
  function qnorm(p) {
    if (!(p > 0)) return -Infinity;
    if (!(p < 1)) return Infinity;
    var q = p - 0.5, r, v;
    if (Math.abs(q) <= 0.425) {
      r = 0.180625 - q * q;
      return q * (((((((2509.0809287301226727 * r + 33430.575583588128105) * r +
        67265.770927008700853) * r + 45921.953931549871457) * r +
        13731.693765509461125) * r + 1971.5909503065514427) * r +
        133.14166789178437745) * r + 3.387132872796366608) /
        (((((((5226.495278852854561 * r + 28729.085735721942674) * r +
        39307.89580009271061) * r + 21213.794301586595867) * r +
        5394.1960214247511077) * r + 687.1870074920579083) * r +
        42.313330701600911252) * r + 1);
    }
    r = Math.sqrt(-Math.log(q < 0 ? p : 1 - p));
    if (r <= 5) {
      r -= 1.6;
      v = (((((((7.7454501427834140764e-4 * r + 0.0227238449892691845833) * r +
        0.24178072517745061177) * r + 1.27045825245236838258) * r +
        3.64784832476320460504) * r + 5.7694972214606914055) * r +
        4.6303378461565452959) * r + 1.42343711074968357734) /
        (((((((1.05075007164441684324e-9 * r + 5.475938084995344946e-4) * r +
        0.0151986665636164571966) * r + 0.14810397642748007459) * r +
        0.68976733498510000455) * r + 1.6763848301838038494) * r +
        2.05319162663775882187) * r + 1);
    } else {
      r -= 5;
      v = (((((((2.01033439929228813265e-7 * r + 2.71155556874348757815e-5) * r +
        0.0012426609473880784386) * r + 0.026532189526576123093) * r +
        0.29656057182850489123) * r + 1.7848265399172913358) * r +
        5.4637849111641143699) * r + 6.6579046435011037772) /
        (((((((2.04426310338993978564e-15 * r + 1.4215117583164458887e-7) * r +
        1.8463183175100546818e-5) * r + 7.868691311456132591e-4) * r +
        0.0148753612908506148525) * r + 0.13692988092273580531) * r +
        0.59983220655588793769) * r + 1);
    }
    return q < 0 ? -v : v;
  }
  // ---- Shapiro-Wilk: Royston AS R94, the algorithm behind R's -------------
  // shapiro.test. Punch list item 5: the shell shipped distNormality empty,
  // and the engine does not degrade silently - it printed
  // "n/a (needs 3-5000 values)" against the student's real cell name, telling
  // them their sample size was wrong when it was not. Verified equal to R's
  // shapiro.test (W < 1e-7, p < 1e-6) across n = 3, 5, 8, 11, 12, 24, 50, 200
  // and 1000, both branch boundaries, and a heavy-ties case.
  function swPoly(c, x) {
    var s = c[0], p = 1;
    for (var i = 1; i < c.length; i++) { p *= x; s += c[i] * p; }
    return s;
  }
  function shapiroWilk(values) {
    var x = [], i;
    for (i = 0; i < values.length; i++)
      if (typeof values[i] === "number" && isFinite(values[i])) x.push(values[i]);
    x.sort(function (a, b) { return a - b; });
    var n = x.length;
    if (n < 3 || n > 5000) return null;
    // A constant sample has no shape to test (R's shapiro.test stops with
    // "all 'x' values are identical").
    if (x[0] === x[n - 1]) return null;
    // W is unchanged by origin and scale, so measure from the middle
    // observation (exact for values sharing an exponent) and divide by the
    // range before forming sums: adding 2^50 to every value no longer moves
    // W (Dec 2026 statistical audit, STAT-06).
    var x0 = x[Math.floor(n / 2)], rng = x[n - 1] - x[0];
    for (i = 0; i < n; i++) x[i] = (x[i] - x0) / rng;
    var m = new Array(n), ssumm2 = 0;
    for (i = 0; i < n; i++) { m[i] = qnorm((i + 1 - 0.375) / (n + 0.25)); ssumm2 += m[i] * m[i]; }
    var rsn = 1 / Math.sqrt(n), a = new Array(n), a1, a2, fac, lo, hi;
    if (n === 3) {
      a[0] = -Math.SQRT1_2; a[1] = 0; a[2] = Math.SQRT1_2;
    } else {
      var ssumm = Math.sqrt(ssumm2);
      a1 = -m[0] / ssumm + swPoly([0, 0.221157, -0.147981, -2.071190, 4.434685, -2.706056], rsn);
      if (n > 5) {
        a2 = -m[1] / ssumm + swPoly([0, 0.042981, -0.293762, -1.752461, 5.682633, -3.582633], rsn);
        fac = Math.sqrt((ssumm2 - 2 * m[0] * m[0] - 2 * m[1] * m[1]) /
                        (1 - 2 * a1 * a1 - 2 * a2 * a2));
      } else {
        a2 = 0;
        fac = Math.sqrt((ssumm2 - 2 * m[0] * m[0]) / (1 - 2 * a1 * a1));
      }
      a[0] = -a1; a[n - 1] = a1;
      if (n > 5) { a[1] = -a2; a[n - 2] = a2; }
      lo = n > 5 ? 2 : 1; hi = n - 1 - lo;
      for (i = lo; i <= hi; i++) a[i] = m[i] / fac;
    }
    var mean = 0, mcorr = 0;
    for (i = 0; i < n; i++) mean += x[i];
    mean /= n;
    for (i = 0; i < n; i++) mcorr += x[i] - mean;
    mean += mcorr / n;
    var num = 0, den = 0;
    for (i = 0; i < n; i++) { num += a[i] * x[i]; den += (x[i] - mean) * (x[i] - mean); }
    if (!(den > 0)) return null;
    var W = num * num / den;
    if (W > 1) W = 1;
    var p, g, mu, sig, y, ln;
    if (n === 3) {
      p = 1.90985931710274 * (Math.asin(Math.sqrt(W)) - 1.04719755119660);
      if (!(p > 0)) p = 0;
      if (p > 1) p = 1;
    } else if (n <= 11) {
      g = swPoly([-2.273, 0.459], n);
      mu = swPoly([0.5440, -0.39978, 0.025054, -6.714e-4], n);
      sig = Math.exp(swPoly([1.3822, -0.77857, 0.062767, -0.0020322], n));
      y = -Math.log(g - Math.log(1 - W));
      p = pnorm(-(y - mu) / sig);   // upper tail directly, no 1 - cancellation
    } else {
      ln = Math.log(n);
      mu = swPoly([-1.5861, -0.31082, -0.083751, 0.0038915], ln);
      sig = Math.exp(swPoly([-0.4803, -0.082676, 0.0030302], ln));
      y = Math.log(1 - W);
      p = pnorm(-(y - mu) / sig);
    }
    return { w: W, p: p, n: n };
  }

  function qt(p, df) {              // upper-half quantiles only (p > 0.5)
    var lo = 0, hi = 1;
    while (tCdf(hi, df) < p && hi < 1e12) hi *= 2;
    for (var i = 0; i < 200; i++) {
      var mid = (lo + hi) / 2;
      if (tCdf(mid, df) < p) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }
  // Standard normal CDF P[X <= x]: a faithful port of R's nmath/pnorm.c
  // (Cody's rational approximations, ~1e-15). Upper tails: use pnorm(-x)
  // (the algorithm is exactly symmetric), never 1 - pnorm(x).
  var _PN_A = [2.2352520354606839287, 161.02823106855587881,
               1067.6894854603709582, 18154.981253343561249,
               0.065682337918207449113];
  var _PN_B = [47.20258190468824187, 976.09855173777669322,
               10260.932208618978205, 45507.789335026729956];
  var _PN_C = [0.39894151208813466764, 8.8831497943883759412,
               93.506656132177855979, 597.27027639480026226,
               2494.5375852903726711, 6848.1904505362823326,
               11602.651437647350124, 9842.7148383839780218,
               1.0765576773720192317e-8];
  var _PN_D = [22.266688044328115691, 235.38790178262499861,
               1519.377599407554805, 6485.558298266760755,
               18615.571640885098091, 34900.952721145977266,
               38912.003286093271411, 19685.429676859990727];
  var _PN_P = [0.21589853405795699, 0.1274011611602473639,
               0.022235277870649807, 0.001421619193227893466,
               2.9112874951168792e-5, 0.02307344176494017303];
  var _PN_Q = [1.28426009614491121, 0.468238212480865118,
               0.0659881378689285515, 0.00378239633202758244,
               7.29751555083966205e-5];
  function pnorm(x) {
    if (!isFinite(x)) return x > 0 ? 1 : 0;
    var M_SQRT_32 = 5.656854249492380195206754896838;
    var M_1_SQRT_2PI = 0.398942280401432677939946059934;
    var eps = 1.1102230246251565e-16 * 0.5;
    var xden, xnum, temp, del, xsq, i;
    var y = Math.abs(x);
    if (y <= 0.67448975) {
      if (y > eps) {
        xsq = x * x;
        xnum = _PN_A[4] * xsq;
        xden = xsq;
        for (i = 0; i < 3; i++) {
          xnum = (xnum + _PN_A[i]) * xsq;
          xden = (xden + _PN_B[i]) * xsq;
        }
      } else { xnum = xden = 0; }
      temp = x * (xnum + _PN_A[3]) / (xden + _PN_B[3]);
      return 0.5 + temp;
    }
    if (y <= M_SQRT_32) {
      xnum = _PN_C[8] * y;
      xden = y;
      for (i = 0; i < 7; i++) {
        xnum = (xnum + _PN_C[i]) * y;
        xden = (xden + _PN_D[i]) * y;
      }
      temp = (xnum + _PN_C[7]) / (xden + _PN_D[7]);
      xsq = Math.trunc(y * 16) / 16;
      del = (y - xsq) * (y + xsq);
      var cum = Math.exp(-xsq * xsq * 0.5) * Math.exp(-del * 0.5) * temp;
      return (x > 0) ? 1 - cum : cum;
    }
    if (-38.4674 < x && x < 8.2924) {
      xsq = 1 / (x * x);
      xnum = _PN_P[5] * xsq;
      xden = xsq;
      for (i = 0; i < 4; i++) {
        xnum = (xnum + _PN_P[i]) * xsq;
        xden = (xden + _PN_Q[i]) * xsq;
      }
      temp = xsq * (xnum + _PN_P[4]) / (xden + _PN_Q[4]);
      temp = (M_1_SQRT_2PI - temp) / y;
      xsq = Math.trunc(x * 16) / 16;
      del = (x - xsq) * (x + xsq);
      var cum2 = Math.exp(-xsq * xsq * 0.5) * Math.exp(-del * 0.5) * temp;
      return (x > 0) ? 1 - cum2 : cum2;
    }
    return x > 0 ? 1 : 0;
  }

  // ---- ranks + correlations (ported from graphbuilder2.js client mirrors) ----
  function ranks(a) {
    var n = a.length, idx = [], i;
    for (i = 0; i < n; i++) idx.push(i);
    idx.sort(function (p, q) { return a[p] - a[q]; });
    var out = new Array(n); i = 0;
    while (i < n) {
      var j = i;
      while (j + 1 < n && a[idx[j + 1]] === a[idx[i]]) j++;
      var avg = (i + j) / 2 + 1;
      for (var k = i; k <= j; k++) out[idx[k]] = avg;
      i = j + 1;
    }
    return out;
  }
  // Pearson r from centred, rescaled deviations (Dec 2026 statistical
  // audit, STAT-04/05): r is the same under any change of origin or units,
  // and a constant column has no r at all (cor.test gives NA), instead of
  // the r = 1 that the mean's rounding error used to invent.
  function pearsonR(xs, ys) {
    var n = xs.length, i;
    if (n < 2 || isConstant(xs) || isConstant(ys)) return null;
    var cx = _centered(xs), cy = _centered(ys);
    if (!(cx.scale > 0) || !(cy.scale > 0)) return null;
    var sxy = 0, sxx = 0, syy = 0;
    for (i = 0; i < n; i++) {
      var dx = cx.d[i] / cx.scale, dy = cy.d[i] / cy.scale;
      sxy += dx * dy; sxx += dx * dx; syy += dy * dy;
    }
    if (!(sxx > 0) || !(syy > 0)) return null;
    var r = sxy / (Math.sqrt(sxx) * Math.sqrt(syy));
    return Math.max(-1, Math.min(1, r));
  }
  function hasTies(a) {
    var seen = {};
    for (var i = 0; i < a.length; i++) {
      if (seen[a[i]]) return true;
      seen[a[i]] = 1;
    }
    return false;
  }
  // t for a correlation near +-1 from the residuals of the fit rather than
  // from 1 - r^2 (V-03, post-fix review, Dec 2026): X = 0..6 with Y = X
  // but the last value raised by 1e-8 has r within rounding of 1, so the
  // old route gave p = 0 where the stored data give about 1.7e-45. Exact
  // zero stays for a fit with no residual at all. Used only when r^2 is
  // above .999999, so every other r keeps the bits it had.
  // The residuals here are near the rounding error of the data, so the
  // means, deviations, sums and slope are carried in double-double
  // arithmetic (about 32 digits; regression audit V-03, Dec 2026): seven
  // points one rounding step off a line gave p = 3.2e-79 where the stored
  // values give 2.0e-81. The t now matches exact rational arithmetic to
  // the last bit on the audit's cases. Inputs are rescaled by powers of
  // two, which is exact, and t does not depend on the units.
  function _ddTwoSum(a, b) { var s = a + b, bb = s - a; return [s, (a - (s - bb)) + (b - bb)]; }
  function _ddSplit(a) { var c = 134217729 * a, h = c - (c - a); return [h, a - h]; }
  function _ddTwoProd(a, b) {
    var p = a * b, A = _ddSplit(a), B = _ddSplit(b);
    return [p, ((A[0] * B[0] - p) + A[0] * B[1] + A[1] * B[0]) + A[1] * B[1]];
  }
  function _ddAdd(x, y) {
    var s = _ddTwoSum(x[0], y[0]), t = _ddTwoSum(x[1], y[1]);
    var h = _ddTwoSum(s[0], s[1] + t[0]);
    return _ddTwoSum(h[0], h[1] + t[1]);
  }
  function _ddMul(x, y) {
    var p = _ddTwoProd(x[0], y[0]);
    return _ddTwoSum(p[0], p[1] + (x[0] * y[1] + x[1] * y[0]));
  }
  function _ddDiv(x, y) {
    var q1 = x[0] / y[0], r = _ddAdd(x, _ddMul([-q1, 0], y));
    var q2 = r[0] / y[0]; r = _ddAdd(r, _ddMul([-q2, 0], y));
    return _ddAdd(_ddTwoSum(q1, q2), [r[0] / y[0], 0]);
  }
  // values times 2^-e, e = the exponent of the largest magnitude (in two
  // steps so 2^-e itself cannot overflow): exact, and keeps squares finite
  function _pow2Scaled(v) {
    var m = 0, i;
    for (i = 0; i < v.length; i++) if (Math.abs(v[i]) > m) m = Math.abs(v[i]);
    if (!(m > 0) || !isFinite(m)) return null;
    var e = Math.floor(Math.log(m) / Math.LN2), e1 = (e / 2) | 0;
    var k1 = Math.pow(2, -e1), k2 = Math.pow(2, e1 - e), out = new Array(v.length);
    for (i = 0; i < v.length; i++) out[i] = (v[i] * k1) * k2;
    return out;
  }
  function _pearsonNearOneT(xs, ys, df) {
    var n = xs.length, i;
    var x = _pow2Scaled(xs), y = _pow2Scaled(ys);
    if (!x || !y) return null;
    var sx = [0, 0], sy = [0, 0];
    for (i = 0; i < n; i++) { sx = _ddAdd(sx, [x[i], 0]); sy = _ddAdd(sy, [y[i], 0]); }
    var mx = _ddDiv(sx, [n, 0]), my = _ddDiv(sy, [n, 0]);
    var dx = new Array(n), dy = new Array(n), sxx = [0, 0], sxy = [0, 0];
    for (i = 0; i < n; i++) {
      dx[i] = _ddAdd([x[i], 0], [-mx[0], -mx[1]]);
      dy[i] = _ddAdd([y[i], 0], [-my[0], -my[1]]);
      sxx = _ddAdd(sxx, _ddMul(dx[i], dx[i]));
      sxy = _ddAdd(sxy, _ddMul(dx[i], dy[i]));
    }
    if (!(sxx[0] > 0)) return null;
    var b = _ddDiv(sxy, sxx), rss = 0;
    for (i = 0; i < n; i++) {
      var bd = _ddMul(b, dx[i]), e = _ddAdd(dy[i], [-bd[0], -bd[1]]), ee = e[0] + e[1];
      rss += ee * ee;
    }
    if (!(rss > 0)) return { exact: true };
    return { t: b[0] * Math.sqrt(sxx[0]) * Math.sqrt(df / rss) };
  }
  function pearsonTest(xs, ys) {
    var n = xs.length;
    var r = pearsonR(xs, ys);
    if (r == null || !isFinite(r)) return null;
    var df = n - 2;
    if (r * r > 0.999999 && df >= 1) {
      var nt = _pearsonNearOneT(xs, ys, df);
      if (nt && nt.exact) return { r: r, p: 0 };
      if (nt && isFinite(nt.t))
        return { r: r, p: Math.max(0, Math.min(1, 2 * tCdf(-Math.abs(nt.t), df))) };
    }
    if (Math.abs(r) >= 1) return { r: r, p: 0 };
    if (df < 1) return { r: r, p: NaN };
    var t = r * Math.sqrt(df / (1 - r * r));
    // Direct tail (tCdf(-|t|) IS the incomplete-beta tail): the naive
    // 2*(1 - tCdf(|t|)) cancels to 0 below ~1e-16 where R still prints
    // the true tiny p.
    var p = 2 * tCdf(-Math.abs(t), df);
    return { r: r, p: Math.max(0, Math.min(1, p)) };
  }

  // Spearman: cor.test parity - a faithful port of R's spearman branch
  // (cor.test.R) + prho.c (AS 89): exact permutation distribution for
  // n <= 9, Edgeworth expansion for 9 < n <= 1290 (tie-free), and the
  // asymptotic t_{n-2} otherwise / with ties. Verified against R in the
  // parity probe.
  var _spearDistCache = {};
  function _spearDist(n) {          // counts of ise = sum d^2 over all perms
    if (_spearDistCache[n]) return _spearDistCache[n];
    var counts = {}, used = new Array(n + 1);
    function rec(pos, s) {
      if (pos > n) { counts[s] = (counts[s] || 0) + 1; return; }
      for (var v = 1; v <= n; v++) {
        if (used[v]) continue;
        used[v] = 1;
        var d = pos - v;
        rec(pos + 1, s + d * d);
        used[v] = 0;
      }
    }
    rec(1, 0);
    _spearDistCache[n] = counts;
    return counts;
  }
  function _pRho(is, n, lower) {    // prho.c: P[S >= is] or P[S < is]
    var pv = lower ? 0 : 1;
    if (n <= 1) return NaN;
    if (is <= 0) return pv;
    var n3 = n * (n * n - 1) / 3;
    if (is > n3) return 1 - pv;
    if (n <= 9) {
      var counts = _spearDist(n), nfac = 1, i;
      for (i = 2; i <= n; i++) nfac *= i;
      var ifr = 0, k;
      for (k in counts) {
        if (!Object.prototype.hasOwnProperty.call(counts, k)) continue;
        if (Number(k) >= is) ifr += counts[k];
      }
      return (lower ? nfac - ifr : ifr) / nfac;
    }
    var c1 = 0.2274, c2 = 0.2531, c3 = 0.1745, c4 = 0.0758, c5 = 0.1033,
        c6 = 0.3932, c7 = 0.0879, c8 = 0.0151, c9 = 0.0072, c10 = 0.0831,
        c11 = 0.0131, c12 = 4.6e-4;
    var y = n, b = 1 / y;
    var x = (6 * (is - 1) * b / (y * y - 1) - 1) * Math.sqrt(y - 1);
    var y2 = x * x;
    var u = x * b * (c1 + b * (c2 + c3 * b) +
        y2 * (-c4 + b * (c5 + c6 * b) -
              y2 * b * (c7 + c8 * b -
                        y2 * (c9 - c10 * b + y2 * b * (c11 - c12 * y2)))));
    var yv = u / Math.exp(y2 / 2);
    pv = (lower ? -yv : yv) + (lower ? pnorm(x) : pnorm(-x));
    return Math.max(0, Math.min(1, pv));
  }
  function spearmanTest(xs, ys) {
    var n = xs.length;
    if (n < 2) return null;
    var rho = pearsonR(ranks(xs), ranks(ys));
    if (rho == null || !isFinite(rho)) return null;
    var q = (n * n * n - n) * (1 - rho) / 6;
    var exact = !(hasTies(xs) || hasTies(ys));
    function pspearman(qq, lower) {
      if (n <= 1290 && exact)
        return _pRho(Math.round(qq) + 2 * (lower ? 1 : 0), n, lower);
      var den = n * (n * n - 1) / 6;
      var r2 = 1 - qq / den;
      var t = r2 / Math.sqrt((1 - r2 * r2) / (n - 2));
      // pt(t, df, lower.tail = !lower); the upper tail goes through
      // tCdf(-t) directly to avoid 1-minus cancellation.
      return lower ? tCdf(-t, n - 2) : tCdf(t, n - 2);
    }
    var p1 = (q > (n * n * n - n) / 6) ? pspearman(q, false) : pspearman(q, true);
    var outS = { r: rho, p: Math.max(0, Math.min(1, Math.min(2 * p1, 1))) };
    if (!exact) {           // ties: the exact p given the ties (CR-03)
      var etS = exactTiedRankP(xs, ys, "spearman");
      if (etS) { outS.p = etS.p; outS.exactTies = true; }
    }
    return outS;
  }

  // Kendall tau-b + p, the graphbuilder2 _xyCorrClient port (full R
  // parity: exact tie-free n < 50 via the pkendall probability DP, else
  // the tie-corrected S-variance normal approximation).
  function _kendallExactP(q, n) {
    var dist = [1], j, k;
    for (j = 2; j <= n; j++) {
      var out = [], len = dist.length + j - 1, run = 0;
      for (k = 0; k < len; k++) {
        run += (k < dist.length ? dist[k] : 0);
        if (k - j >= 0) run -= dist[k - j];
        out.push(run / j);
      }
      dist = out;
    }
    var mid = n * (n - 1) / 4;
    function cum(u) {
      var s2 = 0, k2;
      for (k2 = 0; k2 <= u && k2 < dist.length; k2++) s2 += dist[k2];
      return Math.min(1, Math.max(0, s2));
    }
    // The concordance count is symmetric about mid, so the upper tail
    // P[T >= q] is the lower tail P[T <= T0 - q]: summing that small tail
    // keeps 2/30! for a perfect ordering instead of 1 - (1 - tiny) = 0
    // (Dec 2026 statistical audit, STAT-07).
    var p1 = (q > mid) ? cum(n * (n - 1) / 2 - q) : cum(q);
    return Math.min(1, 2 * p1);
  }
  function kendallTest(xs, ys) {
    var n = xs.length; if (n < 3) return null;
    // A constant column has no tau (cor.test gives NA), not tau = 0, p = 1.
    if (isConstant(xs) || isConstant(ys)) return null;
    var nc = 0, nd = 0, i, j;
    for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) {
      var dx = xs[i] - xs[j], dy = ys[i] - ys[j];
      if (dx === 0 || dy === 0) continue;
      if ((dx > 0) === (dy > 0)) nc++; else nd++;
    }
    var S = nc - nd;
    function tieSizes(a) {
      var m = {}, out2 = [], k3;
      for (k3 = 0; k3 < a.length; k3++) m[a[k3]] = (m[a[k3]] || 0) + 1;
      for (k3 in m) if (Object.prototype.hasOwnProperty.call(m, k3) && m[k3] > 1) out2.push(m[k3]);
      return out2;
    }
    function sumTT(t, f) {
      var s3 = 0, q3;
      for (q3 = 0; q3 < t.length; q3++) s3 += f(t[q3]);
      return s3;
    }
    var xt = tieSizes(xs), yt = tieSizes(ys);
    var T0 = n * (n - 1) / 2;
    var T1 = sumTT(xt, function (t) { return t * (t - 1); }) / 2;
    var T2 = sumTT(yt, function (t) { return t * (t - 1); }) / 2;
    var den = Math.sqrt((T0 - T1) * (T0 - T2));
    var tau = den > 0 ? S / den : 0;
    var pk;
    if (n < 50 && !xt.length && !yt.length) {
      pk = _kendallExactP(nc, n);
    } else {
      var v0 = n * (n - 1) * (2 * n + 5);
      var vt = sumTT(xt, function (t) { return t * (t - 1) * (2 * t + 5); });
      var vu = sumTT(yt, function (t) { return t * (t - 1) * (2 * t + 5); });
      var s1x = sumTT(xt, function (t) { return t * (t - 1); });
      var s1y = sumTT(yt, function (t) { return t * (t - 1); });
      var s2x = sumTT(xt, function (t) { return t * (t - 1) * (t - 2); });
      var s2y = sumTT(yt, function (t) { return t * (t - 1) * (t - 2); });
      var vS = (v0 - vt - vu) / 18 +
          (s1x * s1y) / (2 * n * (n - 1)) +
          (s2x * s2y) / (9 * n * (n - 1) * (n - 2));
      var z = (vS > 0) ? S / Math.sqrt(vS) : 0;
      pk = 2 * pnorm(-Math.abs(z));
    }
    var outK = { r: tau, p: Math.max(0, Math.min(1, pk)) };
    if (xt.length || yt.length) {   // ties: the exact p given the ties (CR-03)
      var etK = exactTiedRankP(xs, ys, "kendall");
      if (etK) { outK.p = etK.p; outK.exactTies = true; }
    }
    return outK;
  }
  // Exact two-sided permutation p for Spearman's rho and Kendall's tau-b
  // when either variable has ties (CR-03, the correlation audit, Dec 2026;
  // Torry: "Exact p given the ties"). R's cor.test, like the old code
  // here, falls back on large-sample approximations as soon as a value
  // repeats, and in small tied samples those run far too small: six
  // points split 3/3 on two binary variables gave Spearman p < .001 and
  // Kendall p = .025, where only 2 of the 20 possible arrangements are as
  // extreme (p = .10). Every distinct arrangement of Y against X (both
  // margins, ties included, held fixed) is equally likely under
  // independence; p is the share whose statistic lies at least as far
  // from its null mean as the observed one. A dynamic program over X's
  // tie groups (state = how many of each Y value are still unplaced)
  // keeps the work bounded by the state count rather than n!. Returns
  // null when it is not feasible (n > 50, more than 2500 states, or the
  // work budget runs out), and the caller keeps the approximation. The
  // widget carries an identical copy (_gb2ExactTiedRankP).
  // Budget raised 400000 -> 1500000 (repair review CR-03, Dec 2026): twelve
  // points with three tied pairs in Y needed about 1e6 steps, so the exact
  // p (.0516) fell back to R's approximation (.0481) with nothing said.
  // The worst case at the new budget is about 0.2 s, and the last results
  // are remembered so a redraw does not count them again. A p that is
  // count / arrangements is put back on that fraction (RK-01's rounding).
  var _etCache = [];
  function exactTiedRankP(xs, ys, method) {
    var key = method + "|" + xs.join(",") + "|" + ys.join(",");
    for (var ci = 0; ci < _etCache.length; ci++)
      if (_etCache[ci].key === key) return _etCache[ci].res;
    var res = _exactTiedRankP(xs, ys, method);
    _etCache.unshift({ key: key, res: res });
    if (_etCache.length > 256) _etCache.length = 256;
    return res;
  }
  function _exactTiedRankP(xs, ys, method) {
    var n = xs.length, i, j;
    if (n < 3 || n > 50 || ys.length !== n) return null;
    var maxStates = 2500, budget = 1500000, work = 0;
    function levels(a) {
      var m = {}, keys = [];
      for (var k = 0; k < a.length; k++) {
        var v = a[k];
        if (!Object.prototype.hasOwnProperty.call(m, v)) { m[v] = 0; keys.push(v); }
        m[v]++;
      }
      keys.sort(function (p, q) { return p - q; });
      return { vals: keys, cnt: keys.map(function (v) { return m[v]; }) };
    }
    var LX = levels(xs), LY = levels(ys);
    if (LX.vals.length < 2 || LY.vals.length < 2) return null;
    function stateCount(L) { var s = 1; for (var k = 0; k < L.cnt.length; k++) { s *= (L.cnt[k] + 1); if (s > 1e12) return Infinity; } return s; }
    // place the variable with the smaller state space; both statistics are
    // symmetric in X and Y
    var A = LX, B = LY, ax = xs, by = ys;
    if (stateCount(LX) < stateCount(LY)) { A = LY; B = LX; ax = ys; by = xs; }
    var nStates = stateCount(B);
    if (!(nStates <= maxStates)) return null;
    var kA = A.vals.length, kB = B.vals.length;
    // midranks doubled (integers): value index -> 2*rank
    function mid2(L) { var out = [], c = 0; for (var k = 0; k < L.cnt.length; k++) { out.push(2 * c + L.cnt[k] + 1); c += L.cnt[k]; } return out; }
    var rA = mid2(A), rB = mid2(B);
    var idxA = {}, idxB = {};
    for (i = 0; i < kA; i++) idxA[A.vals[i]] = i;
    for (i = 0; i < kB; i++) idxB[B.vals[i]] = i;
    // observed statistic
    var tObs = 0;
    if (method === "kendall") {
      for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) {
        var dx = ax[i] - ax[j], dy = by[i] - by[j];
        if (dx === 0 || dy === 0) continue;
        tObs += ((dx > 0) === (dy > 0)) ? 1 : -1;
      }
    } else {
      for (i = 0; i < n; i++) tObs += rA[idxA[ax[i]]] * rB[idxB[by[i]]];
    }
    // null mean
    var sumA = 0, sumB = 0;
    for (i = 0; i < kA; i++) sumA += rA[i] * A.cnt[i];
    for (i = 0; i < kB; i++) sumB += rB[i] * B.cnt[i];
    var E = method === "kendall" ? 0 : sumA * sumB / n;
    // log-factorials for the composition weights
    var lf = [0]; for (i = 1; i <= n; i++) lf.push(lf[i - 1] + Math.log(i));
    // state key: remaining counts of B's values, mixed radix
    var radix = [], r0 = 1;
    for (i = 0; i < kB; i++) { radix.push(r0); r0 *= (B.cnt[i] + 1); }
    var full = 0; for (i = 0; i < kB; i++) full += B.cnt[i] * radix[i];
    // dist: Map state -> Map stat -> weight (relative to the start, scaled)
    var OVER = {};
    var cur = new Map(); cur.set(full, new Map([[0, 1]]));
    try {
    for (var g = 0; g < kA; g++) {
      var size = A.cnt[g], next = new Map();
      cur.forEach(function (dist, key) {
        var rem = [], k2, kk = key;
        for (k2 = 0; k2 < kB; k2++) { rem.push(Math.floor(kk / radix[k2]) % (B.cnt[k2] + 1)); }
        // consumed so far (by earlier, strictly smaller A groups)
        var used = []; for (k2 = 0; k2 < kB; k2++) used.push(B.cnt[k2] - rem[k2]);
        var lessUsed = [], acc = 0;
        for (k2 = 0; k2 < kB; k2++) { lessUsed.push(acc); acc += used[k2]; }
        var totUsed = acc;
        (function rec(v, left, lw, dstat, dkey) {
          if (v === kB) {
            if (left) return;
            var w = Math.exp(lf[size] - lw);
            var nk = key - dkey;
            var nd = next.get(nk); if (!nd) { nd = new Map(); next.set(nk, nd); }
            work += dist.size;
            if (work > budget) throw OVER;
            dist.forEach(function (pw, s) {
              var s2 = s + dstat;
              nd.set(s2, (nd.get(s2) || 0) + pw * w);
            });
            return;
          }
          var maxc = Math.min(rem[v], left);
          for (var c = 0; c <= maxc; c++) {
            var ds;
            if (method === "kendall") {
              // each of these c values (all in this A group, larger A than
              // every earlier one) against earlier B values: earlier smaller
              // B -> concordant, earlier larger B -> discordant
              var below = lessUsed[v], above = totUsed - lessUsed[v] - used[v];
              ds = c * (below - above);
            } else ds = c * rA[g] * rB[v];
            rec(v + 1, left - c, lw + lf[c], dstat + ds, dkey + c * radix[v]);
          }
        })(0, size, 0, 0, 0);
      });
      cur = next;
    }
    } catch (e) { if (e === OVER) return null; throw e; }
    var dist = cur.get(0); if (!dist) return null;
    var tot = 0, ext = 0, dObs = Math.abs(tObs - E), tol = 1e-9 * Math.max(1, Math.abs(E), Math.abs(tObs));
    dist.forEach(function (w, s) { tot += w; if (Math.abs(s - E) >= dObs - tol) ext += w; });
    if (!(tot > 0)) return null;
    // p is (arrangements as extreme) / (all arrangements of the placed
    // variable, n! over its tie counts' factorials): put it back on that
    // fraction when the total is exact in a double (RK-01 rounding)
    var pE = Math.min(1, ext / tot), dE = 1, leftE = n;
    for (var qe = 0; qe < B.cnt.length && dE <= 9007199254740992; qe++) {
      for (var ie = 1, ce = B.cnt[qe]; ie <= ce && dE <= 9007199254740992; ie++) dE = dE * (leftE - ce + ie) > 9007199254740992 ? Infinity : dE * (leftE - ce + ie) / ie;
      leftE -= B.cnt[qe];
    }
    if (pE > 0 && pE < 1 && dE <= 9007199254740992) {
      var cE = pE * dE, rE = Math.round(cE);
      if (Math.abs(cE - rE) <= Math.min(0.25, 1e-9 * Math.max(1, rE))) pE = rE / dE;
    }
    return { p: pE, stat: tObs, states: nStates };
  }

  function corrTest(xs, ys, method) {
    if (method === "spearman") return spearmanTest(xs, ys);
    if (method === "kendall") return kendallTest(xs, ys);
    return pearsonTest(xs, ys);
  }

  // ---- least squares fits with CI (graphbuilder2 _xyFitOLS port; the
  // scaled QR basis spans the same column space as R's poly() fit;
  // confidence intervals require positive residual degrees of freedom) ----
  function matInv(M, p) {
    var A = [], i, j;
    for (i = 0; i < p; i++) {
      A[i] = M[i].slice();
      for (j = 0; j < p; j++) A[i].push(i === j ? 1 : 0);
    }
    for (i = 0; i < p; i++) {
      var piv = i;
      for (j = i + 1; j < p; j++) if (Math.abs(A[j][i]) > Math.abs(A[piv][i])) piv = j;
      if (Math.abs(A[piv][i]) < 1e-12) return null;
      var tmp = A[i]; A[i] = A[piv]; A[piv] = tmp;
      var d = A[i][i];
      for (j = 0; j < 2 * p; j++) A[i][j] /= d;
      for (var r2 = 0; r2 < p; r2++) {
        if (r2 === i) continue;
        var f = A[r2][i];
        if (f === 0) continue;
        for (j = 0; j < 2 * p; j++) A[r2][j] -= f * A[i][j];
      }
    }
    var Inv = [];
    for (i = 0; i < p; i++) Inv[i] = A[i].slice(p);
    return Inv;
  }
  function olsFit(xs, ys, deg, level, xseq) {
    var n = xs.length, p = deg + 1, i, j, k;
    if (n < p || ys.length !== n || deg < 1 || deg > 3) return null;
    // Normalize both coordinates before fitting. Raw powers and normal
    // equations lose rank merely by changing units, and square the design's
    // condition number. Twice-orthogonalized QR avoids both problems for
    // the at-most-four columns used here.
    var x0 = xs[0], y0 = ys[0], xscale = 0, yscale = 0;
    for (i = 0; i < n; i++) {
      if (!isFinite(xs[i]) || !isFinite(ys[i])) return null;
      xscale = Math.max(xscale, Math.abs(xs[i] - x0));
      yscale = Math.max(yscale, Math.abs(ys[i] - y0));
    }
    if (!(xscale > 0) || !isFinite(xscale) || !isFinite(yscale)) return null;
    if (yscale === 0) yscale = 1;
    var z = [], response = [], Q = [], R = [], qty = [];
    for (i = 0; i < n; i++) { z[i] = (xs[i] - x0) / xscale; response[i] = (ys[i] - y0) / yscale; }
    for (j = 0; j < p; j++) {
      R[j] = []; for (k = 0; k < p; k++) R[j][k] = 0;
      var col = []; for (i = 0; i < n; i++) col[i] = Math.pow(z[i], j);
      for (var pass = 0; pass < 2; pass++) {
        for (k = 0; k < j; k++) {
          var dot = 0; for (i = 0; i < n; i++) dot += Q[k][i] * col[i];
          R[k][j] += dot;
          for (i = 0; i < n; i++) col[i] -= dot * Q[k][i];
        }
      }
      var norm2 = 0; for (i = 0; i < n; i++) norm2 += col[i] * col[i];
      var norm = Math.sqrt(norm2);
      // This is a relative rank check in the normalized design, independent
      // of x/y units. Refuse a singular fit instead of inventing coefficients.
      if (!(norm > 1e-12 * Math.sqrt(n))) return null;
      R[j][j] = norm; Q[j] = []; qty[j] = 0;
      for (i = 0; i < n; i++) { Q[j][i] = col[i] / norm; qty[j] += Q[j][i] * response[i]; }
    }
    var beta = [];
    for (j = p - 1; j >= 0; j--) {
      var value = qty[j]; for (k = j + 1; k < p; k++) value -= R[j][k] * beta[k];
      beta[j] = value / R[j][j];
    }
    function fitted(t) {
      var value = beta[p - 1];
      for (var d = p - 2; d >= 0; d--) value = value * t + beta[d];
      return value;
    }
    var rss = 0;
    for (i = 0; i < n; i++) { var e = response[i] - fitted(z[i]); rss += e * e; }
    var dfres = n - p, hasCI = dfres > 0;
    var sigma = hasCI ? Math.sqrt(rss / dfres) : 0;
    var tcrit = hasCI ? qt(1 - (1 - level) / 2, dfres) : 0;
    var out = { xs: [], ys: [] };
    if (hasCI) { out.lwrs = []; out.uprs = []; }
    for (i = 0; i < xseq.length; i++) {
      var t = (xseq[i] - x0) / xscale, yh = y0 + yscale * fitted(t);
      if (!isFinite(xseq[i]) || !isFinite(yh)) return null;
      out.xs.push(xseq[i]); out.ys.push(yh);
      if (hasCI) {
        // ||R^-T b|| gives prediction leverage without forming (X'X)^-1.
        var v = [], power = 1, leverage = 0;
        for (j = 0; j < p; j++) {
          var a = power; power *= t;
          for (k = 0; k < j; k++) a -= R[k][j] * v[k];
          v[j] = a / R[j][j]; leverage += v[j] * v[j];
        }
        var half = yscale * (tcrit * sigma * Math.sqrt(leverage));
        if (!isFinite(half) || !isFinite(yh - half) || !isFinite(yh + half)) return null;
        out.lwrs.push(yh - half); out.uprs.push(yh + half);
      }
    }
    return out;
  }
  // Simple linear regression pieces for the stats overlay + residuals.
  // Simple regression on centred, rescaled deviations (Dec 2026 statistical
  // audit, STAT-04), so slope and R^2 follow a change of origin or units
  // exactly; residuals come from the deviations too.
  function linReg(xs, ys) {
    var n = xs.length;
    if (n < 2 || isConstant(xs)) return null;
    var cx = _centered(xs), cy = _centered(ys), i;
    if (!(cx.scale > 0)) return null;
    var sy = cy.scale > 0 ? cy.scale : 1, sxy = 0, sxx = 0;
    for (i = 0; i < n; i++) {
      var dx = cx.d[i] / cx.scale, dy = cy.d[i] / sy;
      sxy += dx * dy; sxx += dx * dx;
    }
    if (!(sxx > 0)) return null;
    var b = sxy / sxx;                    // slope in scaled units
    var slope = b * sy / cx.scale, intercept;
    if (cy.pre !== cx.pre) slope *= cy.pre / cx.pre;
    intercept = cy.m - slope * cx.m;
    var ys1 = sy * cy.pre;                // y's scale in data units
    var rss = 0, tss = 0, res = new Array(n);
    for (i = 0; i < n; i++) {
      var e = cy.d[i] / sy - b * (cx.d[i] / cx.scale);
      res[i] = e * ys1;
      rss += e * e; tss += (cy.d[i] / sy) * (cy.d[i] / sy);
    }
    return { slope: slope, intercept: intercept,
             r2: tss > 0 ? 1 - rss / tss : NaN, rss: rss * ys1 * ys1,
             residuals: res };
  }
  function loessFit(xs, ys, span, level, xseq) {
    // Direct Gaussian local quadratic LOESS, curve only. Neighborhood sizing
    // follows stats::loess (floor(n * span + 1e-5)), not its default interpolated
    // surface. See docs/REGRESSION-VALIDATION.md for the reference contract.
    var n = xs.length, i;
    if (n < 4 || ys.length !== n || xseq.length < 2) return null;
    for (i = 0; i < n; i++) if (!isFinite(xs[i]) || !isFinite(ys[i])) return null;
    if (!(span > 0)) span = 0.75;
    if (!isFinite(span)) return null;
    var q = Math.min(n, Math.floor(n * span + 1e-5));
    if (q < 4) return null;
    var idx = []; for (i = 0; i < n; i++) idx.push(i);
    idx.sort(function (a, b) { return xs[a] - xs[b]; });
    var sx = [], sy = [];
    for (i = 0; i < n; i++) { sx.push(xs[idx[i]]); sy.push(ys[idx[i]]); }
    function localFit(x0) {
      var lo = 0, hi = n;
      while (lo < hi) { var md = (lo + hi) >> 1; if (sx[md] < x0) lo = md + 1; else hi = md; }
      var L = lo, H = lo;
      while (H - L < q && (L > 0 || H < n)) {
        if (L === 0) H++;
        else if (H === n) L--;
        else if (x0 - sx[L - 1] <= sx[H] - x0) L--;
        else H++;
      }
      var radius = Math.max(x0 - sx[L], sx[H - 1] - x0) * Math.sqrt(Math.max(1, span));
      if (!(radius > 0) || !isFinite(radius)) return NaN;
      var columns = [[], [], []], target = [], anchor = sy[L], scale = 0;
      var j, k, u, t, rootWeight;
      for (u = L; u < H; u++) scale = Math.max(scale, Math.abs(sy[u] - anchor));
      if (!isFinite(scale)) return NaN;
      if (scale === 0) scale = 1;
      for (u = L; u < H; u++) {
        t = (sx[u] - x0) / radius;
        if (Math.abs(t) >= 1) continue;
        rootWeight = Math.pow(1 - Math.pow(Math.abs(t), 3), 1.5);
        columns[0].push(rootWeight);
        columns[1].push(rootWeight * t);
        columns[2].push(rootWeight * t * t);
        target.push(rootWeight * ((sy[u] - anchor) / scale));
      }
      if (target.length < 3) return NaN;
      // Twice-orthogonalized weighted QR on dimensionless local predictors.
      // Avoid normal equations, whose conditioning changes with axis units.
      var Q = [], R = [[0,0,0],[0,0,0],[0,0,0]], rhs = [], beta = [];
      for (j = 0; j < 3; j++) {
        var v = columns[j].slice(), originalNorm = 0;
        for (u = 0; u < v.length; u++) originalNorm += v[u] * v[u];
        originalNorm = Math.sqrt(originalNorm);
        for (var pass = 0; pass < 2; pass++) for (k = 0; k < j; k++) {
          var dot = 0;
          for (u = 0; u < v.length; u++) dot += Q[k][u] * v[u];
          R[k][j] += dot;
          for (u = 0; u < v.length; u++) v[u] -= dot * Q[k][u];
        }
        var norm = 0;
        for (u = 0; u < v.length; u++) norm += v[u] * v[u];
        norm = Math.sqrt(norm);
        if (!(norm > 1e-12 * originalNorm)) return NaN;
        R[j][j] = norm; rhs[j] = 0;
        for (u = 0; u < v.length; u++) { v[u] /= norm; rhs[j] += v[u] * target[u]; }
        Q.push(v);
      }
      for (j = 2; j >= 0; j--) {
        var value = rhs[j];
        for (k = j + 1; k < 3; k++) value -= R[j][k] * beta[k];
        beta[j] = value / R[j][j];
      }
      return anchor + scale * beta[0];
    }
    var out = { xs: [], ys: [] };
    for (i = 0; i < xseq.length; i++) {
      if (!isFinite(xseq[i])) return null;
      var fitted = localFit(xseq[i]);
      // Refuse the whole group if any requested neighborhood is singular.
      // Skipping bad points would silently bridge them with a plausible curve.
      if (!isFinite(fitted)) return null;
      out.xs.push(xseq[i]); out.ys.push(fitted);
    }
    return out;
  }

  // 2x2 symmetric covariance + eigen (closed form) for the ellipses.
  function cov2(xs, ys) {
    var n = xs.length;
    if (n < 2) return null;
    var cx = _centered(xs), cy = _centered(ys), sxx = 0, syy = 0, sxy = 0;
    for (var i = 0; i < n; i++) {
      var dx = cx.d[i], dy = cy.d[i];
      sxx += dx * dx; syy += dy * dy; sxy += dx * dy;
    }
    return { mx: cx.m, my: cy.m,
             sxx: sxx / (n - 1) * cx.pre * cx.pre, syy: syy / (n - 1) * cy.pre * cy.pre,
             sxy: sxy / (n - 1) * cx.pre * cy.pre };
  }
  // Eigen of [[a,b],[b,c]], values DESCENDING (R eigen convention),
  // unit vectors.
  // The second vector is always the first turned 90 degrees, so the two
  // axes stay perpendicular when the covariance is zero or the eigenvalues
  // repeat. Before, both got the same vector there and a data ellipse
  // collapsed to a line (Dec 2026 statistical audit, STAT-09).
  function eigen2(a, b, c) {
    var half = (a - c) / 2;
    var disc = Math.sqrt(half * half + b * b);   // no tr^2/4 - det cancellation
    var l1 = (a + c) / 2 + disc, l2 = (a + c) / 2 - disc;
    var vx, vy;
    if (b !== 0) {
      // (b, l1 - a) and (l1 - c, b) are both eigenvectors of l1; use the
      // one whose entries are not a difference of near-equal numbers.
      if (a >= c) { vx = l1 - c; vy = b; } else { vx = b; vy = l1 - a; }
    } else if (a >= c) { vx = 1; vy = 0; }
    else { vx = 0; vy = 1; }
    var nrm = Math.sqrt(vx * vx + vy * vy);
    var v1 = (nrm > 0 && isFinite(nrm)) ? [vx / nrm, vy / nrm] : [1, 0];
    return { values: [l1, l2], vectors: [v1, [-v1[1], v1[0]]] };
  }

  return {
    sigR: sigR, mean: mean, median: median, mode: mode, sdSample: sdSample,
    logGamma: logGamma, betaInc: betaInc,
    tCdf: tCdf, qt: qt, pnorm: pnorm,
    chisqUpperP: chisqUpperP, qchisq2: qchisq2,
    qnorm: qnorm, shapiroWilk: shapiroWilk,
    ranks: ranks, pearsonR: pearsonR, isConstant: isConstant,
    pearsonTest: pearsonTest, spearmanTest: spearmanTest,
    kendallTest: kendallTest, corrTest: corrTest,
    exactTiedRankP: exactTiedRankP,
    matInv: matInv, olsFit: olsFit, linReg: linReg, loessFit: loessFit,
    cov2: cov2, eigen2: eigen2
  };
})();
