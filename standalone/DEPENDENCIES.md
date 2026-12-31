# Checking Pandion’s dependencies

Pandion ships PDF scripts directly in the browser. The desktop app wraps
the portable page, and the Learn animation uses a separate build. Check all
three before promoting a build.

## Release checks

Run from a full checkout with Python 3.9+, the GitHub CLI, and a current
Node 22 LTS patch or Node 24 LTS patch. Use an account that can read the
public GitHub advisory database.

```sh
bash standalone/build-dist.sh
python3 standalone/verify/dependency-monitor-test.py
python3 scripts/verify/bundled-dependencies.py --online --page standalone/dist/pandion-plots.html
(cd standalone/electron && npm ci --engine-strict --ignore-scripts --no-audit && npm ls --all && npm audit --include=dev --ignore-scripts)
node standalone/verify/dependency-exports.mjs
(cd animations/three-rules && npm audit --include=dev --package-lock-only --ignore-scripts)
```

Repeat the Python monitor with `--page path/to/actual-candidate.html` for each
download and `--page path/to/staged/index.html` for the staged site. It reads
local files only. Supply multiple `--page` arguments in the same invocation.
The offline mode checks fingerprints and declared versions. With
`--online`, the monitor also queries [reviewed GitHub advisories](https://docs.github.com/en/rest/security-advisories/global-advisories)
for exact public npm package versions. A failed request or an unreadable
response stops the check. A clean result covers the listed packages and
the advisories known at that time. It cannot certify nested code within
third-party distributions.

The Dependency review workflow runs on relevant pull requests, main
pushes, manual runs and Mondays. It checks the source, a fresh portable
build, the widget compiler pin and both npm lockfiles. For pull requests
and pushes, each web channel is checked when its index or PDF scripts
change. Scheduled and manual runs check both committed website snapshots.
A stale snapshot stays flagged until its own release is updated. The
workflow has read-only repository access and never deploys.

## Updating the browser and widget libraries

- Review the upstream package, license, release notes and checksums.
  Record reviewed local bytes and the exact upstream version in
  `scripts/verify/bundled-dependencies.json`. Never refresh hashes as a way
  to suppress a mismatch. Newly added vendor JavaScript must be listed.
- The jsPDF 4.2.1 UMD file comes from `jspdf/dist/jspdf.umd.min.js`
  with trailing horizontal whitespace removed. The original distribution
  file has SHA-256 `e6551fcdc32f09d6853b2c5126d18d01d9447e0da618a41a11ebeee0f6c20d54`.
  See the [release notes](https://github.com/parallax/jsPDF/releases/tag/v4.2.1).
- svg2pdf.js 2.7.0 includes the local PF02 image fix. See
  [PATCHES.txt](vendor/PATCHES.txt). Preserve the fix until upstream
  handles large picture URLs in WebKit.
- For a Terser change, update the widget script pin, the monitor inventory
  and the animation dependency as applicable. Check regenerated engine
  bytes and the source hash. Rebuild the animation into a temporary
  directory and compare the output before replacing any shipped assets.
- Run the export, PDF accessibility and symbol checks, the Notebook
  legacy-image check and the dense-plot performance tests. Open the
  actual delivered package in a disposable profile. Confirm chart, Notebook
  and layout exports, including older PNG and JPEG records.

## Desktop overrides

Use Node 22.22.2 or later on the 22 line, or 24.15.0 or later on the 24
line. The desktop manifest scopes each override to its parent. The ranges
include the exact replacement where the major changes so npm 10 can
validate a tree reread from disk after the Electron binary is installed.

- app-builder-lib uses tar 8 and minimatch 11. Electron’s universal
  packager also uses minimatch 11. Older callers of the minimatch 3 and 5
  APIs keep their own patched versions.
- Electron rebuild uses node-gyp 13, which accepts tar 8 and passes an
  input stream explicitly. Forcing tar 8 into node-gyp 12 breaks header
  downloads even when packaging a JavaScript-only app succeeds.
- app-builder-lib and electron-updater use semver 7.8.6 in place of the
  older constrained 7.x versions. The lockfile also fixes the updater’s
  js-yaml version.

When parent releases support fixed versions directly, remove the relevant
overrides and repeat the checks. The API test uses a local loopback server
to serve disposable header data to node-gyp. Also run the Electron smoke
test and package both platforms. A local unsigned directory build cannot
test signing, notarization, installer behavior, or an update from an older
installed version.
