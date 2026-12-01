// Fast, non-publishing contract checks for the release tooling.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

// fileURLToPath, not .pathname: on Windows the pathname of a file URL
// keeps a leading slash before the drive letter (/D:/a/...), which
// path.resolve reads as drive-relative and turns into D:\D:\a\...
const root = path.resolve(fileURLToPath(new URL('.', import.meta.url)), '..', '..');
// Windows checkouts arrive with CRLF line endings; every pattern below is
// written against LF, so normalise on read (the Windows module build failed
// its own contract on 2026-09-13 because the desktop job could not be found).
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8').replace(/\r\n/g, '\n');
function ok(cond, message, result) {
    if (!cond) {
        // Say WHY. These run on runners we cannot attach to, and an
        // assertion that only restates its own title costs a round trip
        // per guess.
        const why = result
            ? `\n  exit: ${result.status}` +
              `\n  stdout: ${(result.stdout || '').trim() || '(empty)'}` +
              `\n  stderr: ${(result.stderr || '').trim() || '(empty)'}`
            : '';
        throw new Error(message + why);
    }
    console.log(`  ok  ${message}`);
}
function run(command, args, options = {}) {
    return spawnSync(command, args, {
        cwd: root,
        encoding: 'utf8',
        ...options
    });
}

const description = read('DESCRIPTION');
const version = description.match(/^Version:\s*(\S+)\s*$/m)[1];
const [major, minor, patch] = version.split('.').map(Number);
const future = `${major}.${minor}.${patch + 1}`;

let result = run('node', ['scripts/release-version.mjs', 'check', version]);
ok(result.status === 0 && /RELEASE VERSION CHECK PASS/.test(result.stdout),
    'all maintained source version references agree', result);
result = run('bash', ['scripts/minify-widget.sh', '--check']);
ok(result.status === 0 && /MINIFIED WIDGET CHECK PASS/.test(result.stdout),
    'the committed minified engine is fresh and parses without downloads', result);

result = run('node', [
    'scripts/release-version.mjs', 'set', future,
    '--date', '2099-12-31', '--dry-run'
]);
ok(result.status === 0 && /DRY RUN PASS/.test(result.stdout),
    'a future version can be projected without editing the repository');

const versionTemp = fs.mkdtempSync(path.join(os.tmpdir(), 'pandion-version-'));
try {
    const versionFiles = [
        'DESCRIPTION', 'jamovi/0000.yaml', 'CITATION.cff',
        'standalone/index.html', 'standalone/js/ps-shell.js',
        // The desktop app reports its version to the OS and the updater,
        // so release-version syncs it too (Jul 29 2026).
        'standalone/electron/package.json',
        'docs/user-guide.html', 'website/index.html', 'website/about.html',
        'website/download.html', 'website/download-jamovi.html',
        'website/gallery.html', 'website/support.html',
        // release-version flips the ledger's unreleased marker at release
        // time, so the isolated copy must carry the ledger too (Sep 2026:
        // without it the sync died on a missing file and this check went red).
        'NUMERICAL-CHANGES.md'
    ];
    // Every site page with a footer. release-version finds them by the
    // footer's marker rather than a list (Nov 2026: a hand-kept list left
    // twenty footers behind), so the copy carries them all and the sync
    // below has to move every one.
    const footerPages = fs.readdirSync(path.join(root, 'website'))
        .filter(name => name.endsWith('.html'))
        .sort()
        .map(name => `website/${name}`)
        .filter(rel => read(rel).includes('data-role="foot-meta"'));
    for (const rel of new Set([...versionFiles, ...footerPages])) {
        const target = path.join(versionTemp, rel);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.copyFileSync(path.join(root, rel), target);
    }
    result = run('node', [
        'scripts/release-version.mjs', 'set', future,
        '--date', '2099-12-31', '--root', versionTemp
    ]);
    ok(result.status === 0, 'version synchronization succeeds in an isolated source copy');
    result = run('node', [
        'scripts/release-version.mjs', 'check', future, '--root', versionTemp
    ]);
    ok(result.status === 0, 'the synchronized source copy passes the version contract');
    const footerSpan = v => `data-role="foot-meta">Version ${v} &middot;`;
    const unmoved = footerPages.filter(rel =>
        !fs.readFileSync(path.join(versionTemp, rel), 'utf8').includes(footerSpan(future)));
    ok(footerPages.length > 0 && unmoved.length === 0,
        `the sync moves every page footer (${footerPages.length} pages)` +
        (unmoved.length ? `; still behind: ${unmoved.join(', ')}` : ''));
    // Controls: a footer left on the previous version (what the Learn,
    // Workshop and Start pages did from 3.1.2 through 3.3.0), and a footer
    // reworded out of the pattern, each fail the contract by name.
    const lagging = footerPages.find(rel => !versionFiles.includes(rel)) || footerPages[0];
    const laggingPath = path.join(versionTemp, lagging);
    const synced = fs.readFileSync(laggingPath, 'utf8');
    for (const [stale, label] of [
        [footerSpan(version), 'a page footer left on the previous version'],
        [`data-role="foot-meta">v${future} &middot;`, 'a page footer reworded out of "Version x.y.z"']
    ]) {
        fs.writeFileSync(laggingPath, synced.replace(footerSpan(future), stale));
        result = run('node', [
            'scripts/release-version.mjs', 'check', future, '--root', versionTemp
        ]);
        ok(result.status !== 0 && result.stderr.includes(lagging),
            `${label} fails the version contract (${lagging})`, result);
    }
} finally {
    fs.rmSync(versionTemp, { recursive: true, force: true });
}

const publish = read('scripts/release.sh');
ok(!/\bgit add\b|\bgit commit\b|\beval\b/.test(publish),
    'publishing never stages, commits, or evals caller text');
ok(/--publish/.test(publish) && /git push --atomic/.test(publish),
    'publishing requires an explicit flag and uses one atomic push');
ok(/release-state\.mjs check/.test(publish),
    'publishing requires a commit-bound preparation receipt');

const prepare = read('scripts/prepare-release.sh');
ok(!/\bgit tag\b|\bgit push\b|\bgit commit\b/.test(prepare),
    'preparation cannot tag, push, or commit');
ok(/--build-only/.test(prepare) && /PS_REQUIRE_R_PARITY=1/.test(prepare),
    'preparation avoids Jamovi side-loading and requires R parity');
ok(read('.gitignore').includes('/.release/'),
    'prepared bundles are excluded from source control');

const standaloneRun = read('standalone/verify/run.sh');
const buildWorkflow = read('.github/workflows/build-jmo.yml');
const validationWorkflow = read('.github/workflows/stats-parity.yml');
const desktopJob = buildWorkflow.match(/^  desktop:\n([\s\S]*?)(?=^  \w+:|$(?![\s\S]))/m)?.[1];
const desktopNodeMajor = Number(desktopJob?.match(/node-version: '(\d+)'/)?.[1]);
const desktopLock = JSON.parse(read('standalone/electron/package-lock.json'));
const electronNodeMinimum = desktopLock.packages['node_modules/electron'].engines.node;
const electronNodeMajor = Number(electronNodeMinimum.match(/^>=\s*(\d+)\./)?.[1]);
ok(desktopNodeMajor > 0 && electronNodeMajor > 0 && desktopNodeMajor >= electronNodeMajor,
    'desktop CI selects a Node major meeting the locked Electron minimum (' +
    electronNodeMinimum + ')');
ok(desktopJob.includes('npm ci --engine-strict'),
    'desktop dependency installation refuses unsupported Node engines');
ok(/^  validation:\n    uses: \.\/\.github\/workflows\/stats-parity\.yml$/m.test(buildWorkflow) &&
   /^  accessibility:\n    uses: \.\/\.github\/workflows\/accessibility\.yml$/m.test(buildWorkflow) &&
   /^  release:\n    needs: \[build, desktop, validation, accessibility\]$/m.test(buildWorkflow),
    'tag publishing requires statistics and accessibility validation in the same workflow');
const accessibilityWorkflow = read('.github/workflows/accessibility.yml');
const accessibilityRun = read('scripts/verify/accessibility-run.sh');
ok(accessibilityWorkflow.includes('run: bash scripts/verify/accessibility-run.sh') &&
   !accessibilityWorkflow.includes('continue-on-error:'),
    'CI requires the accessibility runner and cannot ignore its failure');
ok(accessibilityWorkflow.includes('if: always()') &&
   accessibilityWorkflow.includes('name: accessibility-evidence'),
    'CI retains accessibility evidence even when a check fails');
ok(buildWorkflow.includes('pattern: jmo-*') && buildWorkflow.includes('pattern: desktop-*') &&
   !buildWorkflow.includes('name: Download all artifacts'),
    'review evidence is not mixed into public release downloads');
for (const probe of ['axe-state-check.mjs', 'chart-accessibility-check.mjs',
    'reflow-accessibility-check.mjs', 'pdf-accessibility-check.mjs',
    'export-accessibility-check.mjs', 'accessibility-policy-check.mjs', 'website/verify-axe.mjs', 'a11y-check.mjs'])
    ok(accessibilityRun.includes(probe), 'required accessibility runner includes ' + probe);
ok(accessibilityRun.includes('for surface in source portable hosted') &&
   accessibilityRun.includes('for bundle in source min') &&
   prepare.includes('bash scripts/verify/accessibility-run.sh'),
    'local release preparation covers all application artifacts and both shared bundles');
const sharedRun = read('scripts/verify/run.sh');
const hostScanPosition = sharedRun.indexOf('node "$HERE/a11y-check.mjs"');
ok(hostScanPosition >= 0 && hostScanPosition < sharedRun.indexOf('if [ "$EXTRAS" = "1" ]') &&
   !sharedRun.includes('skipped: axe-core'),
    'the shared accessibility scan is mandatory, including dependency failures');
ok(/^  workflow_call:$/m.test(validationWorkflow) &&
   /^  pull_request:$/m.test(validationWorkflow) &&
   !/continue-on-error:|if:.*always\(/.test(validationWorkflow),
    'statistical validation is reusable, runs on pull requests, and cannot ignore failures');
ok(validationWorkflow.includes('python3 standalone/verify/stats-thirdref-guard.py') &&
   standaloneRun.includes('python3 standalone/verify/stats-thirdref-guard.py'),
    'CI and local verification both exercise negative controls for the independent checker');
// Nine: the three original optional R-parity checks,
// the linkedom guard on hardening-dom-check, and the statistics
// hardening tier's three (the parity fuzzer, the R canary, and the
// scipy third reference), plus the R and SciPy tail references. A missing helper skips with a warning on a
// dev run but must FAIL a release run, where a silent skip is the
// dangerous outcome.
ok((standaloneRun.match(/PS_REQUIRE_R_PARITY/g) || []).length === 9,
    'the optional R/SciPy and DOM dependency checks become mandatory for a release');
for (const probe of ['fit-boundary-guard.mjs', 'fit-boundary-check.mjs', 'loess-direct-guard.mjs', 'loess-direct-check.mjs', 'fit-export-unit.mjs', 'fit-export-check.mjs', 'facet-fit-check.mjs', 'xml-export-check.mjs', 'stats-tail-check.mjs', 'stats-tail-thirdref.py', 'stats-range-check.mjs', 'stats-range-thirdref.py']) {
    ok(standaloneRun.includes('standalone/verify/' + probe) && validationWorkflow.includes('standalone/verify/' + probe),
        probe + ' is included in local and CI validation');
}
ok(standaloneRun.includes('bash standalone/verify/anova-run.sh') &&
   validationWorkflow.includes('bash standalone/verify/anova-run.sh') &&
   validationWorkflow.includes('"car"'),
    'ANOVA package, precision and delivery verification is mandatory locally and in CI');
const anovaGate = read('standalone/verify/anova-run.sh');
for (const required of ['set -euo pipefail', 'anova-reference.R', 'anova-precision.py', '--guard-selftest',
    'anova-host.R', 'for bundle in source min', 'PS_ANOVA_HOST_DIR=', 'PS_PAGE=standalone/dist/pandion-plots.html']) {
    ok(anovaGate.includes(required), 'ANOVA release gate requires ' + required);
}
ok(standaloneRun.includes('stats-tail-check.mjs /tmp/pandion-stats-tail.json --min') &&
   validationWorkflow.includes('stats-tail-check.mjs /tmp/pandion-stats-tail.json --min'),
    'raw tail probabilities are also checked in the compiled numerical core');
ok(standaloneRun.includes('stats-range-check.mjs /tmp/pandion-stats-range.json --min') &&
   validationWorkflow.includes('stats-range-check.mjs /tmp/pandion-stats-range.json --min'),
    'the studentized range is also checked in the compiled numerical core');
ok(!read('standalone/verify/polish-check.mjs')
        .includes("about.version === '3.0.0'") &&
   !read('standalone/verify/hardening-dom-check.mjs')
        .includes("includes('3.0.0')"),
    'standalone tests derive the product version instead of pinning 3.0.0');

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'pandion-release-state-'));
try {
    fs.writeFileSync(path.join(temp, 'probe.txt'), 'release receipt probe\n');
    result = run('node', [
        'scripts/release-state.mjs', 'create',
        '--version', version, '--output', temp,
        '--gate', 'probe-gate'
    ]);
    ok(result.status === 0, 'release receipt creation succeeds');
    result = run('node', [
        'scripts/release-state.mjs', 'check',
        '--version', version, '--output', temp,
        '--require-gate', 'probe-gate'
    ]);
    ok(result.status === 0, 'release receipt validates its commit, gate, and checksum');
    fs.appendFileSync(path.join(temp, 'probe.txt'), 'tampered\n');
    result = run('node', [
        'scripts/release-state.mjs', 'check',
        '--version', version, '--output', temp,
        '--require-gate', 'probe-gate'
    ]);
    ok(result.status !== 0 && /changed after preparation/.test(result.stderr),
        'receipt validation rejects a modified artifact');
} finally {
    fs.rmSync(temp, { recursive: true, force: true });
}

console.log('RELEASE PIPELINE CHECK PASS');
