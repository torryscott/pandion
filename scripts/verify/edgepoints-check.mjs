// Points on the plot edge draw whole (Dec 2026, a student's 1-5 rating
// chart). The categorical data layer is clipped to the plot rect; a point
// whose value sits exactly on an end of the value axis was sliced in half
// by that edge. The engine now adds each in-range point's own outline to
// the clip, so the point draws whole while bars, lines and error bars still
// stop flush at the edge, and a point past the range stays hidden.
//
// Control: against the engine before the fix, the "draws whole" checks on
// every page fail (each edge point shows half), which is the reported bug.
import { createRequire } from 'node:module';
const { chromium } = createRequire('/tmp/x.js')('playwright');
const BUNDLE = process.env.GB2_BUNDLE === 'min' ? 'min' : 'src';
const OUT = process.env.GB2_EDGE_OUT || '/tmp/gb2-edgepoints';

const b = await chromium.launch();
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? '  ok   ' : '  FAIL ') + m); };

// Everything is measured in the page: each mark's in-range status from
// its centre against the plot rect (the clip's first rect), and how much
// of the mark's own painted shape falls inside the clip region (the plot
// rect plus any footprints the engine added), by sampling a grid over the
// mark and keeping only samples inside the mark itself.
const MEASURE = () => {
    const svgs = [...document.querySelectorAll('svg')];
    const svg = svgs.sort((p, q) => {
        const A = p.getBoundingClientRect(), B = q.getBoundingClientRect();
        return B.width * B.height - A.width * A.height;
    })[0];
    const dg = svg.querySelector('[clip-path^="url(#gb2-cat-data-clip"]');
    if (!dg) return { error: 'no clipped data layer' };
    const clip = document.getElementById(dg.getAttribute('clip-path').slice(5, -1));
    const kids = [...clip.children];
    const base = kids.find((k) => k.tagName.toLowerCase() === 'rect');
    const bx0 = +base.getAttribute('x'), by0 = +base.getAttribute('y');
    const bx1 = bx0 + +base.getAttribute('width'), by1 = by0 + +base.getAttribute('height');
    const shapes = kids.map((k) => {
        const t = k.tagName.toLowerCase();
        if (t === 'rect') {
            const x = +k.getAttribute('x'), y = +k.getAttribute('y');
            return { t, x0: x, y0: y, x1: x + +k.getAttribute('width'), y1: y + +k.getAttribute('height') };
        }
        if (t === 'circle') return { t, cx: +k.getAttribute('cx'), cy: +k.getAttribute('cy'), r: +k.getAttribute('r') };
        if (t === 'path') {
            const cs = [...k.getAttribute('d').matchAll(/M([-\d.e]+),([-\d.e]+)a([-\d.e]+)/g)]
                .map((m) => ({ cx: +m[1] + +m[3], cy: +m[2], r: +m[3] }));
            return { t, cs };
        }
        return { t };
    });
    const inClip = (x, y) => shapes.some((s) => {
        if (s.t === 'rect') return x >= s.x0 && x <= s.x1 && y >= s.y0 && y <= s.y1;
        if (s.t === 'circle') return Math.hypot(x - s.cx, y - s.cy) <= s.r;
        if (s.t === 'path') {
            let n = 0;
            for (const c of s.cs) if (Math.hypot(x - c.cx, y - c.cy) <= c.r) n++;
            return n % 2 === 1;
        }
        return false;
    });
    const gInv = dg.getScreenCTM().inverse();
    const marks = [...dg.querySelectorAll('[data-role="data-point"], [data-role="line-marker"]')];
    const rows = [];
    for (const el of marks) {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        const elInv = el.getScreenCTM().inverse();
        let inside = 0, vis = 0;
        const N = 16;
        for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
            const sx = r.left + (i + 0.5) * r.width / N, sy = r.top + (j + 0.5) * r.height / N;
            const lp = new DOMPoint(sx, sy).matrixTransform(elInv);
            const own = el.isPointInFill(lp) || el.isPointInStroke(lp);
            if (!own) continue;
            inside++;
            const gp = new DOMPoint(sx, sy).matrixTransform(gInv);
            if (inClip(gp.x, gp.y)) vis++;
        }
        if (!inside) continue;
        const c = new DOMPoint(r.left + r.width / 2, r.top + r.height / 2).matrixTransform(gInv);
        const inRange = c.x >= bx0 - 0.05 && c.x <= bx1 + 0.05 && c.y >= by0 - 0.05 && c.y <= by1 + 0.05;
        const onEdge = inRange && (Math.abs(c.y - by0) < 1 || Math.abs(c.y - by1) < 1 ||
                                   Math.abs(c.x - bx0) < 1 || Math.abs(c.x - bx1) < 1);
        rows.push({ role: el.getAttribute('data-role'), inRange, onEdge, frac: vis / inside,
                    sx: r.left + r.width / 2, sy: r.top + r.height / 2, sr: Math.max(r.width, r.height) / 2 });
    }
    const top = new DOMPoint(bx0, by0).matrixTransform(dg.getScreenCTM());
    const bars = [...dg.querySelectorAll('path[data-bar-cat]')].map((p) => {
        const q = p.getBoundingClientRect(); return { l: q.left, r: q.right, t: q.top };
    });
    const badge = (document.body.innerText.match(/(\d+) points? outside axis range/) || [])[1] || '0';
    return { rows, edgeTop: top.y, footprints: clip.querySelectorAll('[data-gb2-edge-mark]').length,
             bars, badge: +badge };
};

async function open(name) {
    const ctx = await b.newContext({ viewport: { width: 900, height: 700 } });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(String(e)));
    await page.addInitScript(() => { window.setOption = function () {}; });
    await page.goto(`file://${OUT}/${name}.html`);
    await page.waitForSelector('[data-role="data-point"]', { timeout: 20000 });
    await page.waitForTimeout(500);
    return { page, ctx, errs };
}

for (const name of ['e_bar_15', 'e_bar_15_nobreak', 'e_dot_15', 'e_box_15_h', 'e_bar_zero', 'e_rm_15']) {
    console.log('== ' + name);
    const { page, ctx, errs } = await open(name);
    const m = await page.evaluate(MEASURE);
    ok(!m.error && errs.length === 0, 'drew cleanly (' + (m.error || errs[0] || '') + ')');
    const edge = m.rows.filter((r) => r.onEdge);
    const cut = m.rows.filter((r) => r.inRange && r.frac < 0.97);
    ok(edge.length >= 3, `the fixture puts points on the axis edge (${edge.length})`);
    ok(cut.length === 0, `every in-range point draws whole (${cut.length} of ${m.rows.length} cut, ` +
       `worst ${cut.length ? Math.min(...cut.map((r) => r.frac)).toFixed(2) : '1.00'})`);
    if (name === 'e_bar_15') {
        const n = await page.evaluate(() => {
            const host = document.querySelector('.graphbuilder2-host');
            const clone = host && host.__gb2_harvestClone && host.__gb2_harvestClone();
            return clone ? clone.querySelectorAll('[data-gb2-edge-mark]').length : -1;
        });
        ok(n > 0, `an export of the chart carries the edge points whole (${n} footprints)`);
    }
    await ctx.close();
}

// Max pinned below the bars: the points at 3 draw whole, the points at 4
// and 5 are out of range and are not drawn (the range badge counts them),
// and no bar shows above the edge anywhere but under an edge point's own
// outline.
{
    console.log('== e_bar_trunc');
    const { page, ctx, errs } = await open('e_bar_trunc');
    const m = await page.evaluate(MEASURE);
    ok(!m.error && errs.length === 0, 'drew cleanly');
    const edge = m.rows.filter((r) => r.onEdge);
    const out = m.rows.filter((r) => !r.inRange);
    ok(edge.length >= 3 && edge.every((r) => r.frac >= 0.97), `points at the pinned top draw whole (${edge.length})`);
    ok(out.length === 0, `no point past the top is drawn (${out.length})`);
    ok(m.badge === 46 && m.rows.length + m.badge === 60,
       `the range badge counts the rest (${m.badge} + ${m.rows.length} drawn of 60)`);
    ok(m.bars.length === 2 && m.bars.every((q) => q.t < m.edgeTop - 20), 'both bars run past the pinned top');
    // The range badge is an HTML pill over the plot's top right; take it
    // out of the picture so its own pixels do not count as stray bar.
    await page.evaluate(() => {
        const w = document.querySelector('[data-role="gb2-range-warning"]');
        if (w) w.style.display = 'none';
    });
    const png = await page.screenshot({ type: 'png' });
    const bad = await page.evaluate(async ({ b64, m }) => {
        const img = new Image();
        img.src = 'data:image/png;base64,' + b64;
        await img.decode();
        const cv = document.createElement('canvas');
        cv.width = img.width; cv.height = img.height;
        const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0);
        const edge = m.rows.filter((r) => r.onEdge);
        let n = 0, seen = 0;
        for (let y = Math.round(m.edgeTop) - 9; y <= Math.round(m.edgeTop) - 2; y++) {
            for (const q of m.bars) {
                for (let x = Math.ceil(q.l) + 3; x <= Math.floor(q.r) - 3; x++) {
                    const d = cx.getImageData(x, y, 1, 1).data;
                    if (d[0] > 235 && d[1] > 235 && d[2] > 235) continue;
                    seen++;
                    if (!edge.some((r) => Math.hypot(x + 0.5 - r.sx, y + 0.5 - r.sy) <= r.sr + 1.5)) n++;
                }
            }
        }
        return { n, seen };
    }, { b64: png.toString('base64'), m });
    ok(bad.n === 0, `no bar shows above the edge outside a point (${bad.n} stray pixels, ${bad.seen} under points)`);
    await ctx.close();
}

// One value exactly on the edge, one just past it: the first draws whole,
// the second is out of range, so it is not drawn and the badge counts it.
{
    console.log('== e_justout');
    const { page, ctx, errs } = await open('e_justout');
    const m = await page.evaluate(MEASURE);
    ok(!m.error && errs.length === 0, 'drew cleanly');
    const edge = m.rows.filter((r) => r.onEdge);
    const out = m.rows.filter((r) => !r.inRange);
    ok(edge.length === 1 && edge[0].frac >= 0.97, `the point at exactly 5 draws whole (${edge.length})`);
    ok(out.length === 0 && m.rows.length === 11, `the point at 5.03 is not drawn (${m.rows.length} of 12 drawn)`);
    ok(m.badge === 1, `the range badge counts it (${m.badge})`);
    await ctx.close();
}

await b.close();
console.log(fail ? `edgepoints-check: FAIL (${fail}/${pass + fail})`
                 : `edgepoints-check: PASS (${pass} checks, ${BUNDLE})`);
process.exit(fail ? 1 : 0);
