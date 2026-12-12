// Build the gallery's "Every chart type" section (Dec 2026).
//
//   cd website && python3 -m http.server 8792 &
//   node website/gallery-types.mjs [port]
//
// For every chart type the app draws, this renders one figure from one of
// the app's three built-in example datasets and writes, under
// assets/gallery/types/:
//
//   <stem>.png    the figure, from the app's own export pipeline
//   <stem>.pand   a project file holding that exact chart, which the
//                 gallery's "Open this chart" link hands to the app as
//                 app/?project=/assets/gallery/types/<stem>.pand
//
// and the three example tables as CSV under assets/gallery/data/. It then
// rewrites the section of gallery.html between the gallery-types markers,
// so the cards, their recipe lines and their links always match what was
// rendered. Nothing in that section is hand-editable.
//
// The recipes are the user guide's (scripts/guide-shots.mjs), so the guide
// and the gallery show the same charts. Captions here describe what each
// chart TYPE shows and never state numbers about the data; they instead
// link the full data table, which is the text alternative.
//
// Six types show a featured figure instead (gallery-featured.html): its
// image, project and data come from gallery-shots.mjs and its caption
// states verified numbers, so it is hand-written there. Each featured card
// names the stem it replaces with data-replaces="<stem>"; this script does
// not render that stem and splices the featured card into the same place
// in the family's order. A data-replaces naming a stem that is not in
// FAMILIES is reported as a problem.
//
// It renders against website/app/, the build the live site serves, so a
// .pand written here opens in the app a visitor actually reaches.
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';

function loadPlaywright() {
    for (const base of [process.cwd(), new URL('.', import.meta.url).pathname,
                        '/private/tmp', '/tmp']) {
        try { return createRequire(path.join(base, 'x.js'))('playwright'); }
        catch { /* try the next shared dependency location */ }
    }
    console.error('playwright not found');
    process.exit(2);
}

const PORT = process.argv[2] || '8792';
const HERE = new URL('.', import.meta.url).pathname;
const OUT = path.resolve(HERE, 'assets/gallery/types');
const DATA_OUT = path.resolve(HERE, 'assets/gallery/data');
const PAGE = path.resolve(HERE, 'gallery.html');
const FEATURED = path.resolve(HERE, 'gallery-featured.html');
// 144 DPI: a card is about a third of the page wide, so this is still
// sharp on a 2x screen at roughly half the bytes of the guide's 192.
const DPI = 144;
const { chromium } = loadPlaywright();
const launch = process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {};
const browser = await chromium.launch(launch);
const problems = [];

// The three built-in examples, by the id the app knows them by.
const EXAMPLES = {
    dose: { name: 'Dose response study', csv: 'dose-response-study.csv' },
    practice: { name: 'Reaction time practice', csv: 'reaction-time-practice.csv' },
    wellbeing: { name: 'Student wellbeing survey', csv: 'student-wellbeing-survey.csv' },
};

const CG = { example: 'dose', module: 'plotbuilder', roles: { xvar: 'condition', yvar: 'score', groupVar: 'site' } };
const RM = { example: 'wellbeing', module: 'rmplotbuilder', roles: { measures: ['stress_wk1', 'stress_wk6', 'stress_wk12'], betweenVar: 'residence' } };
const XY = { example: 'wellbeing', module: 'xyplotbuilder', roles: { xvar: 'sleep_hours', yvar: 'gpa' } };
const DI = { example: 'wellbeing', module: 'distplotbuilder', roles: { var: 'screen_hours' } };
const FQ = { example: 'wellbeing', module: 'freqplotbuilder', roles: { var: 'class_year', groupVar: 'residence' } };
const CO = { example: 'wellbeing', module: 'corrplotbuilder', roles: { vars: ['sleep_hours', 'screen_hours', 'gpa', 'exam_score'] } };
const LK = { example: 'wellbeing', module: 'likertplotbuilder', roles: { items: ['q1_belonging', 'q2_support', 'q3_workload', 'q4_facilities', 'q5_recommend'] } };
const fig = (base, extra) => Object.assign({}, base, extra);

// Featured cards from gallery-featured.html, by the stem each replaces.
// Re-indented to the card depth the section uses (8 spaces).
function readFeatured() {
    const out = {};
    const text = fs.readFileSync(FEATURED, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
    const re = /^([ \t]*)<figure\b[^>]*\bdata-replaces="([^"]+)"[^>]*>[\s\S]*?<\/figure>/gm;
    let m;
    while ((m = re.exec(text))) {
        const indent = m[1].length;
        const block = m[0].split('\n').map((l, i) => {
            if (i === 0) return l.slice(indent);
            const lead = l.length - l.trimStart().length;
            return l.slice(Math.min(indent, lead));
        }).map(l => l ? '        ' + l : l).join('\n');
        if (out[m[2]]) problems.push(`gallery-featured.html: two cards replace ${m[2]}`);
        out[m[2]] = block + '\n';
    }
    return out;
}

// Families in the app's own order (MODULE_ORDER in ps-shell.js). `name` is
// the chart type as the chart-type menu words it; `about` says what the
// type is for, in terms true of any data.
const FAMILIES = [
    { id: 'compare-groups', module: 'plotbuilder', figures: [
        fig(CG, { stem: 'cg-bar', name: 'Bar', options: { graphType: 'bar' },
            about: 'Group means as bars with error bars, the most familiar way to compare a numeric outcome across categories.' }),
        fig(CG, { stem: 'cg-line', name: 'Line', options: { graphType: 'line' },
            about: 'Group means joined by lines, which makes a trend or an interaction between two factors easy to follow.' }),
        fig(CG, { stem: 'cg-dot', name: 'Dot', options: { graphType: 'dot' },
            about: 'Each group mean as a point with its error bar, a lighter alternative to bars.' }),
        fig(CG, { stem: 'cg-box', name: 'Box', options: { graphType: 'box' },
            about: 'Median, quartiles and range for each group, with potential outliers marked.' }),
        fig(CG, { stem: 'cg-violin', name: 'Violin', options: { graphType: 'violin' },
            about: 'The full shape of each group’s distribution, mirrored, with a box summary inside.' }),
        fig(CG, { stem: 'cg-raincloud', name: 'Raincloud', options: { graphType: 'raincloud' },
            about: 'Raw points, a box summary and a half-density shape together, so nothing about the groups is hidden.' }),
        { stem: 'cg-facets', name: 'Bar in panels', example: 'dose', module: 'plotbuilder',
            roles: { xvar: 'condition', yvar: 'score', facetVar: 'site' }, options: { graphType: 'bar' },
            about: 'The same comparison repeated in side-by-side panels, one for each level of a third variable.' },
    ] },
    { id: 'repeated-measures', module: 'rmplotbuilder', figures: [
        fig(RM, { stem: 'rm-line', name: 'Line', options: { graphType: 'line' },
            about: 'Means at each occasion joined by lines, one line per group, for change over time.' }),
        fig(RM, { stem: 'rm-bar', name: 'Bar', options: { graphType: 'bar' },
            about: 'Means at each occasion as bars, grouped so the between-groups factor compares within each occasion.' }),
        fig(RM, { stem: 'rm-dot', name: 'Dot', options: { graphType: 'dot' },
            about: 'Means at each occasion as points with error bars, without the visual weight of bars.' }),
        { stem: 'rm-sessions', name: 'Line across four sessions', example: 'practice', module: 'rmplotbuilder',
            roles: { measures: ['session1', 'session2', 'session3', 'session4'], betweenVar: 'group' },
            options: { graphType: 'line' },
            about: 'The same people measured on four sessions, with two training groups compared across them.' },
    ] },
    { id: 'scatter', module: 'xyplotbuilder', figures: [
        { stem: 'xy-groups', name: 'Scatter by group', example: 'wellbeing', module: 'xyplotbuilder',
            roles: { xvar: 'sleep_hours', yvar: 'gpa', groupVar: 'residence' }, options: { graphType: 'scatter' },
            about: 'One point per case, colored by group, to see whether a relationship differs between groups.' },
        fig(XY, { stem: 'xy-fit', name: 'Scatter with fit line', options: { graphType: 'scatter', xyFitType: 'linear' },
            spec: { xyShowFit: true, xyShowCI: true },
            about: 'One point per case with a linear fit and its confidence band, for the direction and strength of a relationship.' }),
        fig(XY, { stem: 'xy-heatmap', name: 'Binned heatmap', options: { graphType: 'scatter', xyBin: 'square' },
            about: 'Points counted into square bins and shaded by count, which stays readable when points overlap heavily.' }),
    ] },
    { id: 'distribution', module: 'distplotbuilder', figures: [
        fig(DI, { stem: 'dist-histogram', name: 'Histogram', options: { graphType: 'histogram' },
            about: 'Values counted into bins, the standard first look at a variable’s shape.' }),
        fig(DI, { stem: 'dist-density', name: 'Density', options: { graphType: 'density' },
            about: 'A smoothed estimate of the distribution’s shape, without the choice of bins.' }),
        fig(DI, { stem: 'dist-histdensity', name: 'Histogram + density', options: { graphType: 'histdensity' },
            about: 'Binned counts with the smoothed curve drawn over them.' }),
        fig(DI, { stem: 'dist-qq', name: 'Q-Q plot', options: { graphType: 'qq' }, spec: { qqBand: true },
            about: 'Observed quantiles against a normal distribution’s, with a reference band, to judge normality.' }),
        fig(DI, { stem: 'dist-ecdf', name: 'Cumulative (ECDF)', options: { graphType: 'ecdf' },
            about: 'The share of cases at or below each value, which reads percentiles straight off the curve.' }),
        fig(DI, { stem: 'dist-box', name: 'Box', options: { graphType: 'box' },
            about: 'Median, quartiles and range of one variable, with potential outliers marked.' }),
        fig(DI, { stem: 'dist-violin', name: 'Violin', options: { graphType: 'violin' },
            about: 'The distribution’s shape mirrored around a box summary.' }),
        fig(DI, { stem: 'dist-raincloud', name: 'Raincloud', options: { graphType: 'raincloud' },
            about: 'Every value, a box summary and a half-density shape in one figure.' }),
        { stem: 'dist-dot', name: 'Dot', example: 'wellbeing', module: 'distplotbuilder',
            roles: { var: 'screen_hours', groupVar: 'chronotype' }, options: { graphType: 'dot', showDataPoints: true },
            about: 'Each group’s mean with every raw value drawn beside it.' },
    ] },
    { id: 'frequencies', module: 'freqplotbuilder', figures: [
        fig(FQ, { stem: 'freq-stacked', name: 'Stacked bar', options: { graphType: 'bar', freqPosition: 'stack' },
            about: 'Counts for each category, split by a second variable and stacked.' }),
        { stem: 'freq-fill-facets', name: 'Proportions in panels', example: 'wellbeing', module: 'freqplotbuilder',
            roles: { var: 'class_year', groupVar: 'residence', facetVar: 'chronotype' },
            options: { graphType: 'bar', freqPosition: 'fill' },
            about: 'Each bar filled to 100% so proportions compare directly, repeated in panels for a third variable.' },
        { stem: 'freq-pie', name: 'Pie', example: 'wellbeing', module: 'freqplotbuilder',
            roles: { var: 'class_year' }, options: { graphType: 'pie' },
            about: 'Category shares of a whole, labeled directly.' },
        { stem: 'freq-donut', name: 'Donut', example: 'wellbeing', module: 'freqplotbuilder',
            roles: { var: 'class_year' }, options: { graphType: 'donut' },
            about: 'Category shares of a whole as a ring, labeled directly.' },
        { stem: 'freq-pareto', name: 'Pareto', example: 'wellbeing', module: 'freqplotbuilder',
            roles: { var: 'study_spot' }, options: { graphType: 'pareto' },
            about: 'Categories sorted from most to least common, with the cumulative share as a line.' },
    ] },
    { id: 'correlation', module: 'corrplotbuilder', figures: [
        fig(CO, { stem: 'corr-heatmap', name: 'Heatmap', options: { graphType: 'corrheatmap' },
            about: 'Every pairwise correlation as a shaded cell on a diverging scale.' }),
        fig(CO, { stem: 'corr-circles', name: 'Circles', options: { graphType: 'corrcircles' },
            about: 'Every pairwise correlation as a circle whose size and shade show its strength.' }),
        fig(CO, { stem: 'corr-numbers', name: 'Numbers', options: { graphType: 'corrnumbers' }, spec: { corrSigStars: true },
            about: 'Every pairwise correlation written as a number, with significance stars.' }),
        fig(CO, { stem: 'corr-mixed', name: 'Mixed', options: { graphType: 'corrmixed' },
            about: 'Numbers on one side of the diagonal and shaded shapes on the other.' }),
    ] },
    { id: 'likert', module: 'likertplotbuilder', figures: [
        fig(LK, { stem: 'likert-diverging', name: 'Diverging', options: { graphType: 'likertdiverging' },
            about: 'Responses centered on neutral, disagreement to the left and agreement to the right, so items compare at a glance.' }),
        fig(LK, { stem: 'likert-stacked', name: '100% stacked', options: { graphType: 'likertstacked' },
            about: 'Each item’s full response mix as one bar from 0 to 100%.' }),
        fig(LK, { stem: 'likert-means', name: 'Item means', options: { graphType: 'likertmeans' },
            about: 'The mean response to each item with its interval, for a compact summary.' }),
    ] },
];

const CHART = '#psroot svg[data-role="gb2-chart-svg"]';

async function session() {
    // Fresh context per figure: the app autosaves to localStorage and would
    // otherwise start each figure from the previous one's state.
    const ctx = await browser.newContext({
        viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
    await ctx.addInitScript(() => {
        try { localStorage.clear(); sessionStorage.setItem('psstandalone.welcome.dismissed', '1'); } catch (e) {}
        try { localStorage.setItem('psstandalone.coach.clickToEdit.v1', '1'); } catch (e) {}
    });
    const page = await ctx.newPage();
    page.on('pageerror', e => problems.push('pageerror: ' + e.message));
    page.on('response', r => { if (r.status() >= 400) problems.push(r.status() + ' ' + r.url()); });
    await page.goto(`http://127.0.0.1:${PORT}/app/`, { waitUntil: 'load' });
    await page.waitForTimeout(1200);
    return { ctx, page };
}

async function draw(page, f) {
    await page.evaluate((ex) => window.PS_SHELL.openExample(ex), f.example);
    await page.waitForTimeout(700);
    await page.evaluate((f) => {
        const S = window.PS_SHELL;
        S.setWorkspace('chart');
        S.setModule(f.module);
        S.setRoles(f.module, f.roles);
    }, f);
    await page.waitForTimeout(700);
    // setRoles silently nulls a role whose column type it will not accept.
    const trouble = await page.evaluate((f) => {
        const got = window.PS_SHELL.rolesStore() || {};
        const missing = Object.keys(f.roles).filter(k => {
            const v = got[k];
            return Array.isArray(f.roles[k]) ? !(v && v.length) : !v;
        });
        const ph = window.PS_SHELL.buildRaw && window.PS_SHELL.buildRaw().placeholder;
        return { missing, ph: ph || null };
    }, f);
    if (trouble.missing.length) problems.push(`${f.stem}: roles dropped: ${trouble.missing.join(', ')}`);
    if (trouble.ph) problems.push(`${f.stem}: placeholder instead of a chart: ${trouble.ph}`);
    await page.evaluate((opts) => { for (const [k, v] of Object.entries(opts || {})) window.setOption(k, v); }, f.options);
    if (f.spec) await page.evaluate((sp) => window.setOption('chartSpec', JSON.stringify(sp)), f.spec);
    await page.waitForTimeout(1600);
    await page.waitForFunction((sel) => {
        const s = document.querySelector(sel);
        return s && s.querySelectorAll('*').length > 40;
    }, CHART, { timeout: 20000 });
    await page.mouse.move(4, 880);
    await page.evaluate(() => document.activeElement && document.activeElement.blur
        && document.activeElement.blur());
    await page.waitForTimeout(300);
    const type = await page.evaluate(() => window.PS_SHELL.optionStore().graphType);
    if (type !== f.options.graphType)
        problems.push(`${f.stem}: chart type is ${type}, expected ${f.options.graphType}`);
}

// PNG size from its IHDR chunk, so the page can reserve the box.
function pngSize(buf) { return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) }; }

const featured = readFeatured();
const stems = new Set(FAMILIES.flatMap(fam => fam.figures.map(f => f.stem)));
for (const s of Object.keys(featured))
    if (!stems.has(s)) problems.push(`gallery-featured.html: data-replaces="${s}" is not a figure stem in FAMILIES`);

fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(DATA_OUT, { recursive: true });
let roleLabels = null;
const written = new Set();
const rendered = {};

for (const fam of FAMILIES) {
    for (const f of fam.figures) {
        if (featured[f.stem]) continue;
        const { ctx, page } = await session();
        try {
            await draw(page, f);
            if (!roleLabels) roleLabels = await page.evaluate(() => {
                const out = {};
                for (const [k, m] of Object.entries(window.PSData.MODULES))
                    out[k] = { label: m.label, roles: Object.fromEntries((m.roles || []).map(r => [r.key, r.label])) };
                return out;
            });
            const got = await page.evaluate(async (dpi) => {
                const S = window.PS_SHELL;
                const blob = await S.exportBlob('png', dpi, 'white');
                const png = await new Promise(r => {
                    const fr = new FileReader();
                    fr.onload = () => r(fr.result.split(',')[1]);
                    fr.readAsDataURL(blob);
                });
                const pand = S.projectText();
                const csv = S.tableToCsv(JSON.parse(pand).project.table);
                return { png, pand, csv };
            }, DPI);
            const buf = Buffer.from(got.png, 'base64');
            fs.writeFileSync(path.join(OUT, f.stem + '.png'), buf);
            fs.writeFileSync(path.join(OUT, f.stem + '.pand'), got.pand);
            const ex = EXAMPLES[f.example];
            if (!written.has(f.example)) {
                fs.writeFileSync(path.join(DATA_OUT, ex.csv), got.csv + '\n');
                written.add(f.example);
            }
            rendered[f.stem] = Object.assign(pngSize(buf), { rows: got.csv.split('\n').length - 1 });
            console.log(`  ${f.stem}  ${Math.round(buf.length / 1024)} KB png, `
                + `${Math.round(got.pand.length / 1024)} KB project`);
        } catch (e) {
            problems.push(f.stem + ': ' + e.message.split('\n')[0]);
        }
        await ctx.close();
    }
}
await browser.close();

// ------------------------------------------------------------------ page
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const list = a => a.length < 3 ? a.join(' and ') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
function recipe(f) {
    const labels = roleLabels[f.module].roles;
    return Object.entries(f.roles).map(([k, v]) =>
        `${esc(labels[k] || k)}: ${esc(Array.isArray(v) ? v.join(', ') : v)}`).join(' &middot; ');
}
function altText(f, famLabel) {
    const r = f.roles;
    const vars = r.vars || r.items || r.measures;
    let what;
    if (r.yvar && r.xvar && f.module === 'xyplotbuilder') what = `${r.yvar} against ${r.xvar}`;
    else if (r.yvar) what = `${r.yvar} by ${r.xvar}`;
    else if (r.var) what = r.var;
    else what = list(vars);
    const by = r.groupVar || r.betweenVar;
    return `${f.name} chart (${famLabel}) of ${what}${by ? ', by ' + by : ''}`
        + `${r.facetVar ? ', in panels by ' + r.facetVar : ''}`;
}
let html = '';
const nav = FAMILIES.map(fam =>
    `      <li><a href="#types-${fam.id}">${esc(roleLabels[fam.module].label)}</a></li>`).join('\n');
html += `  <section class="wrap types" aria-labelledby="types-heading">
    <h2 id="types-heading">Every chart type</h2>
    <p class="page-lede">
      One of each chart the app draws, most of them made from the example
      data that comes with it. Open any of them to start from that exact
      chart, or download the data to see every value behind it.
    </p>
    <ul class="fam-nav" aria-label="Chart families">
${nav}
    </ul>
`;
for (const fam of FAMILIES) {
    const famLabel = roleLabels[fam.module].label;
    html += `
    <section class="fam" id="types-${fam.id}" aria-labelledby="types-${fam.id}-h">
      <h3 id="types-${fam.id}-h">${esc(famLabel)}</h3>
      <div class="tgrid">
`;
    for (const f of fam.figures) {
        if (featured[f.stem]) { html += featured[f.stem]; continue; }
        const sz = rendered[f.stem];
        if (!sz) continue;
        const ex = EXAMPLES[f.example];
        html += `        <figure class="g t">
          <div class="g-frame"><img width="${sz.w}" height="${sz.h}" loading="lazy" decoding="async"
            src="assets/gallery/types/${f.stem}.png" data-image-kind="data-bearing"
            aria-describedby="t-${f.stem}-desc"
            alt="${esc(altText(f, famLabel))}"></div>
          <figcaption id="t-${f.stem}-desc"><b>${esc(f.name)}</b>
            ${esc(f.about)}
            <span class="recipe">${recipe(f)}</span>
            <span class="sr-only">Drawn from the ${esc(ex.name)} example
            (${sz.rows} rows). Every value in this chart is in that table,
            linked below as a CSV file.</span></figcaption>
          <p class="g-actions"><a class="g-open" href="app/?project=/assets/gallery/types/${f.stem}.pand">Open this chart<span class="sr-only">: ${esc(f.name)}, ${esc(famLabel)}</span></a>
            <a class="g-data" href="assets/gallery/data/${ex.csv}" download>Data (CSV)<span class="sr-only">: ${esc(ex.name)}</span></a></p>
        </figure>
`;
    }
    html += `      </div>
    </section>
`;
}
html += `  </section>
`;

const START = '<!-- gallery-types:start (generated by gallery-types.mjs; do not hand-edit) -->';
const END = '<!-- gallery-types:end -->';
const pageText = fs.readFileSync(PAGE, 'utf8');
const a = pageText.indexOf(START), b = pageText.indexOf(END);
if (a < 0 || b < a) problems.push('gallery.html has no gallery-types markers');
else {
    fs.writeFileSync(PAGE, pageText.slice(0, a + START.length) + '\n' + html + '  ' + pageText.slice(b));
    console.log(`\nwrote ${Object.keys(rendered).length} generated and `
        + `${Object.keys(featured).filter(s => stems.has(s)).length} featured cards into gallery.html`);
}

if (problems.length) {
    console.error('\nPROBLEMS:');
    console.error([...new Set(problems)].join('\n'));
    process.exit(1);
}
