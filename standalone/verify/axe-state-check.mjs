// Whole-application axe gate for the standalone shell.
//
// Unlike the shared-widget audit, this opens the real start center, every
// workspace, all six application menus, the command palette, and the major
// modal families. All selected A/AA violations block, regardless of impact.
// Full violation and incomplete evidence is retained in PS_A11Y_OUT.
import { createAxeReport } from '../../scripts/verify/axe-report.mjs';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import path from 'node:path';

function resolveFrom(name) {
    for (const base of [process.env.GB2_NODE_BASE, process.cwd(), new URL('.', import.meta.url).pathname,
                        '/private/tmp', '/tmp'].filter(Boolean)) {
        try { return createRequire(path.join(base, 'x.js')).resolve(name); }
        catch { /* try the next shared dependency location */ }
    }
    return null;
}
const playwrightPath = resolveFrom('playwright');
const axePath = resolveFrom('axe-core');
if (!playwrightPath || !axePath) {
    console.error(
        'axe-state-check: playwright and axe-core are required. ' +
        'For a local audit, install axe-core in /tmp.');
    process.exit(2);
}
const { chromium } = createRequire(playwrightPath)('playwright');
const axeSource = readFileSync(
    path.join(path.dirname(axePath), 'axe.min.js'), 'utf8');
const pageUrl = 'file://' + (process.env.PS_PAGE
    ? path.resolve(process.env.PS_PAGE)
    : path.resolve(new URL('.', import.meta.url).pathname, '..', 'index.html'));
const imageFixture = path.resolve(new URL('.', import.meta.url).pathname,
    'fixtures', 'probe-image.png');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
page.on('filechooser', () => {}); // Playwright dismisses an unhandled file chooser and Chromium reports that as cancel, which the app honours; a listener keeps the chooser open
const pageErrors = [];
const contractFailures = [];
page.on('pageerror', error => pageErrors.push(String(error)));
await page.goto(pageUrl);
await page.waitForTimeout(700);
await page.addScriptTag({ content: axeSource });

const evidence = createAxeReport({ suite: 'shell', artifact: pageUrl });
async function audit(label) {
    await evidence.scan(page, label);
}
async function auditShellDialog(label, id, open) {
    await page.focus('#ps-load');
    await open();
    await page.waitForTimeout(180);
    const opened = await page.evaluate(dialogId => {
        const dialog = document.getElementById(dialogId);
        return {
            shown: !!dialog && dialog.style.display === 'flex',
            focusInside: !!dialog && dialog.contains(document.activeElement),
            inert: document.querySelector('.ps-page').hasAttribute('inert'),
        };
    }, id);
    contract(opened.shown && opened.focusInside && opened.inert,
        label + ' opens with focus inside and the app background inert');
    await audit(label);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(80);
    const closed = await page.evaluate(dialogId => ({
        shown: document.getElementById(dialogId).style.display,
        focused: document.activeElement && document.activeElement.id,
        inert: document.querySelector('.ps-page').hasAttribute('inert'),
    }), id);
    contract(closed.shown === 'none' && closed.focused === 'ps-load' &&
        !closed.inert,
        label + ' closes with Escape and restores its opener');
}
function contract(condition, message) {
    if (condition) console.log('  ok  ' + message);
    else {
        contractFailures.push(message);
        console.log('  FAIL ' + message);
    }
}

console.log('case 1: start center');
await audit('Start center');
await page.click('#ps-welcome-sample');
await page.waitForTimeout(900);

console.log('case 2: complete workspaces');
await audit('Charts workspace');
let rolePattern = await page.evaluate(() => {
    const filled = Array.from(document.querySelectorAll(
        '#ps-slots .ps-slot-filled'));
    return {
        filled: filled.length,
        groups: filled.filter(node => node.getAttribute('role') === 'group' &&
            node.tabIndex === -1).length,
        changeButtons: filled.filter(node => {
            const button = node.querySelector('.ps-slot-change');
            return button && /Change|Add/.test(button.textContent) &&
                button.hasAttribute('aria-label');
        }).length,
        nestedButtons: filled.filter(node =>
            node.getAttribute('role') === 'button' &&
            !!node.querySelector('button')).length,
    };
});
contract(rolePattern.filled >= 2 &&
    rolePattern.groups === rolePattern.filled &&
    rolePattern.changeButtons === rolePattern.filled &&
    rolePattern.nestedButtons === 0,
    'filled role assignments are named groups with native Change/Add controls');
await page.locator('#ps-slots .ps-slot-filled .ps-slot-change').first().focus();
await page.keyboard.press('Enter');
await page.waitForTimeout(100);
contract(await page.locator('#ps-slots .ps-role-picker').isVisible(),
    'the filled-role Change control opens its picker from the keyboard');
await audit('Charts role picker');
contract(await page.evaluate(() => {
    const covered = document.querySelector('#ps-slots button[data-role-key="groupVar"]');
    if (!covered) return false;
    covered.focus();
    return document.activeElement !== covered;
}), 'covered role controls cannot receive keyboard focus behind the picker');
await page.keyboard.press('Escape');
await page.locator('#ps-slots button[data-role-key="groupVar"]').focus();
await page.keyboard.press('Enter');
contract(await page.locator('#ps-slots .ps-role-card[data-role-key="groupVar"] .ps-role-picker').isVisible(),
    'closing the picker restores keyboard access to the next role');
await page.keyboard.press('Escape');
await page.evaluate(() => window.PS_SHELL.setWorkspace('data'));
await page.waitForTimeout(350);
await audit('Data workspace');
await page.evaluate(async () => {
    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
    window.PS_SHELL.addLayout();
    await sleep(700);
    window.PS_SHELL.setWorkspace('layout');
    await sleep(300);
});
await page.click('#ps-laddtext');
await page.waitForTimeout(150);
await audit('Layouts workspace');

console.log('case 3: all application menus');
const menuNames = await page.locator('[data-ps-menu]').evaluateAll(nodes =>
    nodes.map(node => node.getAttribute('data-ps-menu')));
for (const menu of menuNames) {
    await page.click('[data-ps-menu="' + menu + '"]');
    // 180ms, not 60: command enable-state syncs on open, and the chrome's
    // 90ms color transition means a just-enabled item is mid-flight from
    // its disabled gray - axe at 60ms once sampled #90969c on data-compute
    // (dist pass only; the inlined engine shifts boot timing) and flagged a
    // contrast failure on a frame of animation. Settle past the transition.
    await page.waitForTimeout(180);
    await audit(menu[0].toUpperCase() + menu.slice(1) + ' menu');
    await page.keyboard.press('Escape');
}

console.log('case 4: palette and every specialized modal family');
await page.focus('#ps-load');
await page.keyboard.press('Control+Shift+P');
await page.waitForTimeout(150);
await audit('Command palette');
await page.keyboard.press('Escape');

await page.click('#ps-load');
await page.waitForTimeout(150);
await audit('Load Data dialog');
await page.keyboard.press('Escape');

await page.evaluate(() => window.PS_SHELL.runCommand('export'));
await page.waitForTimeout(150);
await audit('Export dialog');
await page.keyboard.press('Escape');

await auditShellDialog('New chart dialog', 'ps-analysis-gallery',
    () => page.evaluate(() => window.PS_SHELL.runCommand('new-chart')));
await auditShellDialog('Help me choose dialog', 'ps-help-choose',
    () => page.evaluate(() => window.PS_SHELL.showHelpMeChoose()));
await auditShellDialog('New layout dialog', 'ps-layout-gallery',
    () => page.evaluate(() => window.PS_SHELL.runCommand('new-layout')));
await auditShellDialog('Computed variable dialog', 'ps-formula-dialog',
    () => page.evaluate(() => window.PS_SHELL.runCommand('data-compute')));
await auditShellDialog('Reshape dialog', 'ps-reshape-dialog',
    () => page.evaluate(() => window.PS_SHELL.runCommand('data-reshape')));
await auditShellDialog('Preferences dialog', 'ps-preferences',
    () => page.evaluate(() => window.PS_SHELL.runCommand('preferences')));
await auditShellDialog('About dialog', 'ps-about-dialog',
    () => page.evaluate(() => window.PS_SHELL.runCommand('about')));
await auditShellDialog('What’s new dialog', 'ps-whatsnew-dialog',
    () => page.evaluate(() => window.PS_SHELL.runCommand('whats-new')));
await auditShellDialog('Keyboard shortcuts dialog', 'ps-shortcuts-dialog',
    () => page.evaluate(() => window.PS_SHELL.runCommand('shortcuts')));
await auditShellDialog('Diagnostics dialog', 'ps-diagnostics',
    () => page.evaluate(() => window.PS_SHELL.runCommand('diagnostics')));
// The diagram wizards (Oct 2026) open on a layout: the first one, or a
// new one when the project has none yet.
await auditShellDialog('Find and replace in layout dialog', 'ps-lreplace-dialog',
    () => page.evaluate(() => {
        const lay = window.PS_SHELL.charts().find(c => c.type === 'layout');
        if (lay) window.PS_SHELL.switchChart(lay.id); else window.PS_SHELL.addLayout();
        window.PS_SHELL.setWorkspace('layout');
        window.PS_SHELL.runCommand('layout-replace');
    }));
await auditShellDialog('Diagram wizards dialog', 'ps-wizard-dialog',
    () => page.evaluate(() => {
        const lay = window.PS_SHELL.charts().find(c => c.type === 'layout');
        if (lay) window.PS_SHELL.switchChart(lay.id); else window.PS_SHELL.addLayout();
        window.PS_SHELL.setWorkspace('layout');
        window.PS_SHELL.runCommand('insert-wizard');
    }));

await page.evaluate(() => {
    window.PS_SHELL.setWorkspace('layout');
    window.PS_IMG_WARN_BYTES = 40;
});
await page.focus('#ps-load');
await page.setInputFiles('#ps-laddimage-file', imageFixture);
await page.waitForTimeout(180);
const imageDialog = await page.evaluate(() => ({
    shown: document.getElementById('ps-imgsize-dialog').style.display,
    focusInside: document.getElementById('ps-imgsize-dialog')
        .contains(document.activeElement),
    inert: document.querySelector('.ps-page').hasAttribute('inert'),
}));
contract(imageDialog.shown === 'flex' && imageDialog.focusInside &&
    imageDialog.inert,
    'Large image dialog opens through its real file-selection route');
await audit('Large image dialog');
await page.keyboard.press('Escape');
await page.waitForTimeout(80);
contract(await page.evaluate(() =>
    document.getElementById('ps-imgsize-dialog').style.display === 'none' &&
    document.activeElement.id === 'ps-load' &&
    !document.querySelector('.ps-page').hasAttribute('inert')),
    'Large image dialog closes with Escape and restores its opener');
await page.evaluate(() => { window.PS_IMG_WARN_BYTES = null; });
// The Image rail (Oct 2026): an image item selected with its frame on and
// its scale bar fields unfolded, every control labeled.
await page.evaluate(() => {
    const cv = document.createElement('canvas'); cv.width = 200; cv.height = 150;
    cv.getContext('2d').fillRect(0, 0, 200, 150);
    const c = window.PS_SHELL.chart();
    c.items.push({ id: 'axeimg', kind: 'image', src: cv.toDataURL('image/png'),
                   natW: 200, natH: 150, x: 20, y: 20, w: 200, h: 150,
                   frame: 'thin', sbShow: true, sbPerPixel: 0.5 });
    window.PS_SHELL.selectLayoutItems(['axeimg']);
});
await page.waitForTimeout(250);
contract(await page.evaluate(() =>
    document.getElementById('ps-layout-image-section').style.display === '' &&
    document.getElementById('ps-limg-barfields').style.display === ''),
    'the Image rail shows with its scale bar fields unfolded');
await audit('Image rail');
// The Box rail with its shape row, on a shape, and the Arrow rail on a
// curved arrow with a free end (its Bend row shown).
await page.evaluate(() => {
    const c = window.PS_SHELL.chart();
    c.items.push({ id: 'axeshape', kind: 'box', shape: 'hexagon', text: 'Step',
                   x: 240, y: 20, w: 150, h: 90, fill: '#ffffff', border: 'thin', corner: 4 });
    c.items.push({ id: 'axecurve', kind: 'arrow', from: { id: 'axeshape' }, to: null,
                   route: 'curved', heads: 'end', width: 1.5, color: '#22364d',
                   x: 0, y: 0, bx: 120, by: 160 });
    window.PS_SHELL.selectLayoutItems(['axeshape']);
});
await page.waitForTimeout(250);
contract(await page.evaluate(() =>
    document.querySelectorAll('#ps-lbox-shapes button[data-lbox-shape]').length === 19),
    'the Box rail lists the nineteen shapes');
await audit('Shape rail');
await page.evaluate(() => window.PS_SHELL.selectLayoutItems(['axecurve']));
await page.waitForTimeout(250);
contract(await page.evaluate(() =>
    document.getElementById('ps-larrow-bend-row').style.display === ''),
    'the Arrow rail shows Bend for a curved arrow with a free end');
await audit('Curved arrow rail');
// The Layers list with a hidden row, a locked row and a selected row.
await page.evaluate(() => {
    const c = window.PS_SHELL.chart();
    c.items.find(i => i.id === 'axeimg').hidden = true;
    c.items.find(i => i.id === 'axeshape').locked = true;
    window.PS_SHELL.selectLayoutItems(['axeshape']);
});
await page.waitForTimeout(250);
contract(await page.evaluate(() =>
    document.querySelectorAll('#ps-layout-layers .ps-llayer').length >= 3 &&
    !!document.querySelector('#ps-layout-layers .ps-llayer-hidden') &&
    !!document.querySelector('#ps-layout-layers .ps-llayer-locked')),
    'the Layers list shows hidden and locked rows');
await audit('Layers list');
// The Drawing rail on a brushed path (its brush rows and colors shown).
await page.evaluate(() => {
    const c = window.PS_SHELL.chart();
    c.items.push({ id: 'axepath', kind: 'path', x: 60, y: 300, w: 220, h: 80, closed: false, smooth: true,
                   points: [[0, 1], [0.3, 0], [0.7, 1], [1, 0]], stroke: '#22364d', width: 1.5, brush: 'dna' });
    window.PS_SHELL.selectLayoutItems(['axepath']);
});
await page.waitForTimeout(250);
contract(await page.evaluate(() =>
    document.getElementById('ps-layout-path-section').style.display === '' &&
    document.getElementById('ps-lpath-brush-rows').style.display === ''),
    'the Drawing rail shows its brush rows for a brushed path');
await audit('Drawing rail');
// A timeline that keeps its table (Nov 2026): its rail with every list
// filled (events, phases, a break in time, two groups), and its table
// reopened in the wizard dialog.
await page.evaluate(() => {
    const c = window.PS_SHELL.chart();
    c.items.push({ id: 'axeplan', kind: 'timeline', x: 60, y: 420, w: 520, h: 84, fontSize: 11,
        color: '#22364d', width: 1.5, labels: 'above', ends: 'arrow', ticks: [], bands: [],
        plan: { axis: { start: 0, end: 20, step: 2, unit: 'Day', format: 'prefix' }, rows: ['Drug', 'Vehicle'],
                events: [{ name: 'Surgery', when: '0', marker: 'arrow' },
                         { name: 'Doses', when: '4-10', row: 'Drug', color: '#902634' }],
                phases: [{ name: 'Recovery', from: 0, to: 4, fill: '#d9e6f7' },
                         { name: 'Treatment', from: 4, to: 10, fill: '#fbe9c0', row: 'Drug' }],
                breaks: [{ from: 12, to: 18 }] } });
    window.PS_SHELL.selectLayoutItems(['axeplan']);
});
await page.waitForTimeout(250);
// The rail shows what was clicked (Nov 2026): the timeline as a whole with
// its two folds open, then each kind of part on its own.
await page.evaluate(() => {
    ['ps-ltl-partsfold', 'ps-layout-pos-section'].forEach(id => { const d = document.getElementById(id); if (d && !d.open) d.open = true; });
});
await page.waitForTimeout(150);
contract(await page.evaluate(() =>
    document.getElementById('ps-ltl-main').style.display === '' &&
    document.getElementById('ps-ltl-add-event').getClientRects().length > 0 &&
    document.getElementById('ps-layout-page-sections').style.display === 'none' &&
    document.querySelectorAll('#ps-ltl-parts [data-ltl-part]').length === 7 &&
    document.getElementById('ps-ctx-lx').getClientRects().length > 0),
    'the Timeline rail: the Add buttons, the Parts list (axis, two events, two phases, two groups) and Position and size, opened');
await audit('Planned timeline rail');
const partPanel = async (kind, idx, label, ready) => {
    await page.evaluate(([kind, idx]) => window.PS_SHELL.selectTimelinePart('axeplan', kind, idx), [kind, idx]);
    await page.waitForTimeout(200);
    contract(await page.evaluate(ready), label);
};
await partPanel('event', 1, 'the event panel: name, when, five marks, three sizes, colors, a row choice and Delete',
    () => document.getElementById('ps-ltl-ev-name-1').value === 'Doses' &&
          document.querySelectorAll('#ps-ltl-part [data-ltl-ev="marker"]').length === 5 &&
          document.querySelectorAll('#ps-ltl-part [data-ltl-size] input[type="range"]').length === 3 &&
          document.querySelectorAll('#ps-ltl-part [data-ltl-ev="ink"]').length === 12 &&
          !!document.querySelector('#ps-ltl-part [data-cc-auto]') &&
          document.querySelector('#ps-ltl-part [data-ltl-ev="row"]').value === 'Drug' &&
          document.getElementById('ps-layout-layers-section').style.display === 'none' &&
          document.querySelectorAll('.ps-litem [data-role="lay-part-halo"]').length === 1);
await audit('Timeline event panel');
await partPanel('phase', 1, 'the phase panel: name, from and to, fills, a row choice and Delete',
    () => document.getElementById('ps-ltl-ph-name-1').value === 'Treatment' &&
          document.querySelectorAll('#ps-ltl-part [data-ltl-ph="fillto"]').length === 18 &&
          document.querySelectorAll('#ps-ltl-part [data-cc-tab]').length === 2);
await audit('Timeline phase panel');
// The color picker the chip opens under the row, in both of its views, and
// the text color of the phase with its Auto choice.
await page.click('#ps-ltl-cc-cur');
await page.waitForTimeout(200);
contract(await page.evaluate(() => {
    const d = document.querySelector('#ps-ltl-cc-dock .ps-lcp');
    return !!d && d.querySelector('.ps-lcp-sv').getClientRects().length > 0 &&
           d.querySelector('.ps-lcp-hue').getClientRects().length > 0 &&
           d.querySelector('.ps-lcp-light').getClientRects().length > 0 &&
           d.querySelector('.ps-lcp-hex').value === '#fbe9c0' &&
           document.getElementById('ps-ltl-cc-cur').getAttribute('aria-expanded') === 'true'; }),
    'the color picker docked under the row: the square, hue, lightness and the hex of the fill');
await audit('Timeline phase panel, color picker');
await page.click('#ps-ltl-cc-dock [data-lcp-tab="swatches"]');
await page.waitForTimeout(150);
contract(await page.evaluate(() => document.querySelectorAll('#ps-ltl-cc-dock .ps-lcp-std .ps-lcp-cell').length === 12 &&
    document.querySelectorAll('#ps-ltl-cc-dock .ps-lcp-hues .ps-lcp-cell').length === 96 &&
    document.querySelector('#ps-ltl-cc-dock .ps-lcp-hues .ps-lcp-cell').getClientRects().length > 0),
    'its Swatches view: the standard twelve and twelve hues in eight shades');
await audit('Timeline phase panel, swatches');
await page.click('#ps-ltl-cc-dock [data-lcp-tab="hsv"]');
await page.click('#ps-ltl-part [data-cc-tab="text"]');
await page.waitForTimeout(150);
contract(await page.evaluate(() => { const a = document.querySelector('#ps-ltl-part [data-cc-auto]');
    return !!a && a.getAttribute('aria-pressed') === 'true' &&
           document.querySelectorAll('#ps-ltl-part [data-ltl-ph="textink"]').length === 12; }),
    'the text color of the phase: Auto and the standard twelve');
await audit('Timeline phase panel, text color');
await page.click('#ps-ltl-part [data-cc-tab="fill"]');
await page.click('#ps-ltl-cc-cur');
await page.waitForTimeout(150);
await partPanel('row', 0, 'the group panel: name, Move up greyed, Move down, Delete',
    () => document.getElementById('ps-ltl-rw-name-0').value === 'Drug' &&
          document.querySelector('#ps-ltl-part [data-ltl-rw="up"]').disabled);
await audit('Timeline group panel');
await partPanel('axis', -1, 'the axis panel: unit, range, the break, and the line settings opened',
    () => { const d = document.getElementById('ps-ltl-linefold'); if (d && !d.open) d.open = true;
            return document.getElementById('ps-ltl-ax-unit').value === 'Day' &&
                   document.querySelectorAll('#ps-ltl-breaks .ps-ltl-item').length === 1 &&
                   document.querySelector('[data-ltl-ends]').getClientRects().length > 0; });
await audit('Timeline axis panel');
// The hand-built kind: a tick and a band.
await page.evaluate(() => {
    const c = window.PS_SHELL.chart();
    c.items.push({ id: 'axefree', kind: 'timeline', x: 60, y: 560, w: 360, h: 84, fontSize: 11,
        color: '#22364d', width: 1.5, labels: 'above', ends: 'plain',
        ticks: [{ pos: 0, label: 'Start', sub: 'Day 0' }, { pos: 0.5, label: 'Dose', sub: '' }, { pos: 1, label: 'End', sub: '' }],
        bands: [{ a: 0, b: 1, label: 'Baseline', fill: '#e8f0fb' }] });
    window.PS_SHELL.selectLayoutItems(['axefree']);
    window.PS_SHELL.selectTimelinePart('axefree', 'tick', 0);
});
await page.waitForTimeout(200);
contract(await page.evaluate(() => document.getElementById('ps-ltl-tick-label-0').value === 'Start' &&
    document.querySelectorAll('#ps-ltl-part input').length === 4),
    'the tick panel: label, second label, place and width');
await audit('Timeline tick panel');
await page.evaluate(() => window.PS_SHELL.selectTimelinePart('axefree', 'band', 0));
await page.waitForTimeout(200);
contract(await page.evaluate(() => document.querySelectorAll('#ps-ltl-part select').length === 2 &&
    document.querySelector('#ps-ltl-part [data-ltl-band="label"]').value === 'Baseline'),
    'the band panel: its two ticks, its label and its fills');
await audit('Timeline band panel');
await page.evaluate(() => {
    const c = window.PS_SHELL.chart();
    c.items = c.items.filter(i => i.id !== 'axefree');
    window.PS_SHELL.selectLayoutItems(['axeplan']);
});
await page.waitForTimeout(200);
await auditShellDialog('Edit timeline dialog', 'ps-wizard-dialog',
    () => page.evaluate(() => window.PS_SHELL.editTimelineTable('axeplan')));
await page.evaluate(() => {
    const c = window.PS_SHELL.chart();
    delete c.items.find(i => i.id === 'axeimg').hidden;
    delete c.items.find(i => i.id === 'axeshape').locked;
});

console.log('case 5: row-filter popover and shared lower chart editor');
await page.evaluate(() => window.PS_SHELL.setWorkspace('data'));
await page.waitForTimeout(220);
await page.click('#ps-data-filter-btn');
await page.waitForTimeout(100);
contract(await page.locator('#ps-filtermenu').isVisible(),
    'the row-filter dialog is open');
await audit('Row-filter dialog');
await page.keyboard.press('Escape');

await page.evaluate(() => window.PS_SHELL.setWorkspace('chart'));
await page.waitForTimeout(500);
const editorOpened = await page.evaluate(() => {
    const bar = document.querySelector('svg [data-bar-cat]');
    if (!bar) return false;
    for (const type of ['pointerdown', 'pointerup', 'click'])
        bar.dispatchEvent(new PointerEvent(type, {
            bubbles: true, cancelable: true, pointerId: 1, isPrimary: true,
        }));
    return true;
});
await page.waitForTimeout(500);
contract(editorOpened && await page.locator('.gb2-panel').isVisible(),
    'a chart part opens the shared lower editor');
// The shared editor is part of the complete standalone experience. Its
// compact swatches use the WCAG 2.2 spacing exception, so both target size
// and ordinary A/AA findings are release blocking here.
await audit('Shared lower chart editor');

if (pageErrors.length)
    console.log('  FAIL page errors: ' + pageErrors.join(' | '));
await browser.close();
const summary = evidence.finish([...pageErrors, ...contractFailures]);
if (summary.failed) {
    console.log('\nSTANDALONE AXE STATE CHECK: ' +
        (summary.blockingRules + summary.errors) +
        ' BLOCKING FAILURE(S)');
    process.exit(1);
}
console.log('\nSTANDALONE AXE STATE CHECK: PASS');
