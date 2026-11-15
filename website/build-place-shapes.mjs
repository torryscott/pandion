// Builds assets/usage-places-shapes.js, the outlines behind the two maps on
// the usage page ("Where visitors come from", Nov 2026), from Natural Earth's
// public-domain 1:110m files:
//
//   node website/build-place-shapes.mjs <countries.geojson> <states.geojson>
//
// where the two inputs are ne_110m_admin_0_countries.geojson and
// ne_110m_admin_1_states_provinces.geojson from
// https://github.com/nvkelso/natural-earth-vector (folder geojson/). Only
// the output is kept in the repository; rerun this when the outlines need
// to change. No dependencies.
//
// The world is drawn in the Equal Earth projection (Savric, Patterson and
// Jenny 2018), which keeps areas true, as a map shaded by count should;
// Antarctica is left out. The United States is an Albers equal-area conic
// (standard parallels 29.5 and 45.5 degrees, the Census convention) for the
// lower 48 and the District of Columbia, with Alaska and Hawaii drawn on
// their own conics as insets at the lower left, as US maps usually are.
// Coordinates are rounded to a tenth of a unit on a 960-wide drawing.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [countriesFile, statesFile] = process.argv.slice(2);
if (!countriesFile || !statesFile) {
    console.error('usage: node website/build-place-shapes.mjs <ne_110m_admin_0_countries.geojson> <ne_110m_admin_1_states_provinces.geojson>');
    process.exit(2);
}
const read = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const D = Math.PI / 180;
const WIDTH = 960;

// A feature's property, whatever its letter case (the country file uses
// upper case keys, the state file lower case).
function prop(f, name) {
    const p = f.properties || {};
    for (const k of Object.keys(p)) if (k.toLowerCase() === name.toLowerCase()) return p[k];
    return undefined;
}
function polygonsOf(geom) {
    if (!geom) return [];
    if (geom.type === 'Polygon') return [geom.coordinates];
    if (geom.type === 'MultiPolygon') return geom.coordinates;
    return [];
}

// ---- projections (unit sphere, y pointing up) ----
function equalEarth(lon, lat) {
    const A1 = 1.340264, A2 = -0.081106, A3 = 0.000893, A4 = 0.003796, M = Math.sqrt(3) / 2;
    const l = lon * D, t = Math.asin(M * Math.sin(lat * D));
    const t2 = t * t, t6 = t2 * t2 * t2;
    const x = (l * Math.cos(t)) / (M * (A1 + 3 * A2 * t2 + t6 * (7 * A3 + 9 * A4 * t2)));
    const y = t * (A1 + A2 * t2 + t6 * (A3 + A4 * t2));
    return [x, y];
}
function albers(lon0, lat0, p1, p2) {
    const s1 = Math.sin(p1 * D), n = (s1 + Math.sin(p2 * D)) / 2;
    const C = Math.cos(p1 * D) ** 2 + 2 * n * s1;
    const rho0 = Math.sqrt(C - 2 * n * Math.sin(lat0 * D)) / n;
    return (lon, lat) => {
        // Keep the longitude difference within half a turn, so the Aleutian
        // islands past the date line sit west of Alaska, not across the map.
        let dl = lon - lon0;
        dl = ((dl + 540) % 360) - 180;
        const rho = Math.sqrt(C - 2 * n * Math.sin(lat * D)) / n, th = n * dl * D;
        return [rho * Math.sin(th), rho0 - rho * Math.cos(th)];
    };
}

// ---- geometry helpers ----
function projectRings(polys, proj) {
    return polys.map(poly => poly.map(ring => ring.map(([lon, lat]) => proj(lon, lat))));
}
function boundsOf(list) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const polys of list) for (const poly of polys) for (const ring of poly) for (const [x, y] of ring) {
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}
// Scale and flip (y up becomes y down), then shift.
function place(polys, scale, ox, oy) {
    return polys.map(poly => poly.map(ring => ring.map(([x, y]) => [x * scale + ox, -y * scale + oy])));
}
const r1 = v => Math.round(v * 10) / 10;
const num = v => { const s = r1(v).toFixed(1); return s.endsWith('.0') ? s.slice(0, -2) : s; };
// An SVG path in relative steps between points already rounded to a tenth,
// so the steps are exact and the outline does not drift.
function pathOf(polys) {
    let d = '';
    for (const poly of polys) for (const ring of poly) {
        const pts = [];
        for (const [x, y] of ring) {
            const p = [r1(x), r1(y)];
            const last = pts[pts.length - 1];
            if (!last || last[0] !== p[0] || last[1] !== p[1]) pts.push(p);
        }
        if (pts.length > 1 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) pts.pop();
        if (pts.length < 3) continue;
        d += 'M' + num(pts[0][0]) + ' ' + num(pts[0][1]);
        let step = '';
        for (let i = 1; i < pts.length; i++) {
            const dx = num(pts[i][0] - pts[i - 1][0]), dy = num(pts[i][1] - pts[i - 1][1]);
            step += (dy.startsWith('-') ? dx + dy : dx + ' ' + dy).replace(/^/, step && !dx.startsWith('-') ? ' ' : '');
        }
        d += 'l' + step + 'z';
    }
    return d;
}

// ---- the world ----
const countries = read(countriesFile).features;
const world = [];
for (const f of countries) {
    let code = prop(f, 'ISO_A2');
    if (!/^[A-Z]{2}$/.test(code || '')) code = prop(f, 'ISO_A2_EH');
    if (!/^[A-Z]{2}$/.test(code || '')) code = '';
    if (code === 'AQ' || prop(f, 'ADM0_A3') === 'ATA') continue;
    const name = String(prop(f, 'NAME') || prop(f, 'ADMIN') || code);
    world.push({ code, name, polys: projectRings(polygonsOf(f.geometry), equalEarth) });
}
const wb = boundsOf(world.map(c => c.polys));
const pad = 4;
const ws = (WIDTH - 2 * pad) / wb.w;
const worldH = Math.ceil(wb.h * ws + 2 * pad);
const worldShapes = world.map(c => [c.code, c.name,
    pathOf(place(c.polys, ws, pad - wb.x0 * ws, pad + wb.y1 * ws))]);

// ---- the United States ----
const states = read(statesFile).features.filter(f => prop(f, 'iso_a2') === 'US' || prop(f, 'adm0_a3') === 'USA');
const lower = albers(-96, 37.5, 29.5, 45.5);
const ak = albers(-154, 50, 55, 65);
const hi = albers(-157, 3, 8, 18);
const parts = { lower: [], ak: [], hi: [] };
for (const f of states) {
    const code = String(prop(f, 'postal') || '').toUpperCase();
    if (!/^[A-Z]{2}$/.test(code)) continue;
    const name = String(prop(f, 'name') || code);
    const which = code === 'AK' ? 'ak' : code === 'HI' ? 'hi' : 'lower';
    const proj = which === 'ak' ? ak : which === 'hi' ? hi : lower;
    parts[which].push({ code, name, polys: projectRings(polygonsOf(f.geometry), proj) });
}
const lb = boundsOf(parts.lower.map(s => s.polys));
const us = (WIDTH - 2 * pad) / lb.w;
const usH = Math.ceil(lb.h * us + 2 * pad);
const usShapes = [];
for (const s of parts.lower) usShapes.push([s.code, s.name, pathOf(place(s.polys, us, pad - lb.x0 * us, pad + lb.y1 * us))]);
// Insets: Alaska at 0.35 of the main scale (it would otherwise be a third
// of the map), Hawaii at the main scale, both sitting on the bottom edge
// at the lower left, where the Pacific is.
const insetAt = (list, scale, left, bottom) => {
    const b = boundsOf(list.map(s => s.polys));
    for (const s of list) usShapes.push([s.code, s.name, pathOf(place(s.polys, scale, left - b.x0 * scale, bottom + b.y0 * scale))]);
    return { w: b.w * scale, h: b.h * scale };
};
const akBox = insetAt(parts.ak, us * 0.35, pad + 6, usH - pad - 2);
insetAt(parts.hi, us, pad + 6 + akBox.w + 22, usH - pad - 2);

const out = {
    source: 'Natural Earth 1:110m (public domain), naturalearthdata.com',
    world: { w: WIDTH, h: worldH, shapes: worldShapes },
    us: { w: WIDTH, h: usH, shapes: usShapes },
};
const here = path.dirname(fileURLToPath(import.meta.url));
const target = path.join(here, 'assets', 'usage-places-shapes.js');
const text = '// Generated by website/build-place-shapes.mjs from Natural Earth (1:110m,\n' +
    '// public domain); do not edit by hand. Each shape is [code, name, SVG path]:\n' +
    '// ISO 3166-1 country codes for the world, postal state codes for the US.\n' +
    'window.PANDION_PLACE_SHAPES = ' + JSON.stringify(out) + ';\n';
fs.writeFileSync(target, text);
console.log('wrote ' + path.relative(process.cwd(), target) + ': ' + text.length + ' bytes, ' +
    worldShapes.length + ' countries (' + worldShapes.filter(s => !s[0]).length + ' without a code) at ' + WIDTH + 'x' + worldH +
    ', ' + usShapes.length + ' states at ' + WIDTH + 'x' + usH);
