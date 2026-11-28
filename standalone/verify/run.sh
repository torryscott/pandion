#!/bin/bash
# Standalone Pandion Plots verification: shell probes + feature probes +
# R-parity battery, run on the dev page AND the built single-file dist.
#
# Usage: bash standalone/verify/run.sh
#
# The feature probes run several at a time (standalone/verify/run-pool.mjs):
# the ones that hold a time ceiling or count frames run alone afterwards
# (serial-probes.txt), and a probe that fails beside others gets one run by
# itself before it counts, named in the summary either way. PS_JOBS sets how
# many run at once (default: the machine's performance cores, 2 to 6).
# PS_JOBS=1 is the plain one-after-another loop, stopping at the first
# failure, exactly as this script always ran.
# PDF structure probes require pypdf==6.10.0 in python3 (or PS_PYTHON).
#
# The parity step needs R + jmvcore (it drives the real jamovi marshalling
# to produce expectations); when R is unavailable the shell probes still
# run and the parity step is skipped with a warning.
set -e
cd "$(dirname "$0")/../.."
if [ "${PS_PDF_BASELINE:-0}" != "0" ]; then
    echo "ERROR: PDF capture-only mode cannot be used for full verification." >&2
    exit 2
fi

# Feature probes added by the M4 application-frame work. Each is
# self-contained and honors PS_PAGE (except hardening-dom-check, which
# reads index.html source directly and runs once).
FEATURE_PROBES="branding-check axe-state-check bypass-accessibility-check busy-check column-sizing-check \
computed-variables-check computed-grid-refresh-check case-count-check control-focus-check bar-choice-accessibility-check character-shortcut-check coverage-gaps-check chart-accessibility-check export-accessibility-check pdf-accessibility-check grid-autofit-check \
chart-check-check compare-pairs-apa-check chart-from-selection-check chart-groups-check chart-size-check corr-method-echo-check bracket-orientation-check ymax-bracket-grow-check corr-decimals-label-check \
default-style-routes-check curve-handle-check grown-canvas-check column-gestures-check chrome-check clipboard-check copy-image-check copy-moment-check correctness-check \
data-integrity-check workspace-sequence-check data-commandbar-check data-menu-check data-roundtrip-fuzz stash-guard-check pixel-truth-check corpus-compat-check build-stamp-check separator-accessibility-check \
data-undo-check dates-check eyedropper-check doclifecycle-check tab-accessibility-check drag-feel-check \
drag-selection-check outside-canvas-check hmc-list-check hidden-vars-check sigma-freshness-check stats-judgment-check \
empty-states-check engine-stamp-check flyout-align-check filter-honesty-check examples-check exclusion-bridge-check \
find-scope-check findpop-check find-columns-check finish-five-check fitpanes-check formula-unit-check formula-vocab-check formula-recipes-check formula-explain-check formula-signature-check formula-term-check \
grid-keys-check grid-enter-mode-check large-project-check large-autosave-check cell-edit-scope-check grid-column-window-check help-check hierarchy-check hidden-selection-check multi-column-type-check role-chip-order-check typed-alpha-check chip-chart-order-check chip-glide-check hist-facet-bins-check eb-method-preview-check
identifier-advice-check inspector-freshness-check menu-selection-check \
panel-controls-size-check \
view-zoom-drag-check about-desktop-check inline-editor-zoom-check fit-wobble-check picker-hold-check outlier-picker-check scroll-anchor-check toolbar-redock-check stats-width-check reserve-rearm-check help-dock-route-check help-tab-switch-check aspect-lock-check editor-focus-check category-spacing-check notebook-copy-check axis-role-labels-check open-by-link-check find-open-data-check share-link-check paste-preview-check welcome-recents-check setup-link-check keep-stats-check mode-stat-check tours-check distinguish-live-check launch-ping-check \
missing-codes-check header-row-check level-variants-check typechange-cost-check \
missing-filter-check omv-missing-rules-check autosave-honesty-check \
data-papercuts-check dist-dot-allowlist-check stats-alpha-allowlist-check data-disclosure-check grid-wide-perf-check omv-derived-check \
grid-accessibility-check \
help-me-choose-check chooser-target-check menu-pointer-check import-errors-check layout-image-check modal-accessibility-check \
layout-arrange-check layout-clipboard-check layout-orientation-check layout-rail-check layout-selectall-check layout-reuse-check layout-undo-check layout-page-edges-check library-bridge-check \
layout-accessibility-check layout-text-check layout-font-check layout-figure-check layout-parts-check layout-timeline-check layout-timeline-plan-check layout-timeline-parts-check layout-color-check layout-parts-polish-check layout-diagrams-check arrow-nudge-check pdf-symbols-check export-formats-check image-decor-check layout-shapes-check layout-layers-check layout-finish-check layout-marks-check layout-transform-check layout-image-check layout-lens-check layout-path-check \
linked-selection-check motion-check narrow-check mobile-check novice-affordances-check \
overlay-reload-check overlay-restore-check pane-debusy-check panel-reveal-check panelcap-check panel-dock-check hover-webkit-check gap-seam-check percol-missing-check \
pane-scroll-cue-check perf-check picker-persistence-check pinboard-check polish-check preferences-check \
 title-squeeze-check \
notebook-record-check notebook-pages-check notebook-undo-check notebook-drift-check \
  guide-formulas-check keep-fidelity-check copyformat-check export-paint-check export-pattern-check \
range-badge-drag-check \
probed-bugs-check provenance-check rail-icons-check punchlist-check swatch-row-check reachability-check recents-check reshape-check \
reflow-accessibility-check \
row-filters-check filter-formula-check filter-reasons-check filter-asformula-check filter-help-check \
shape-plural-check statusbar-check stats-prefs-check density-check \
textscale-check scatter-ring-check \
safety-check \
silent-failure-check selection-menus-check spreadsheet-gaps-check teaching-check \
tokens-check toolbar-labels-check toolbar-scroll-cue-check typing-check units-check update-check void-honesty-check wizard-parity-check variable-levels-check visuals-check \
xlsx-import-check launch-eval-fixes-check launch-contract-check empty-title-commit-check first-data-type-check exclusion-everywhere-check keyboard-step-check part-consistency-check"

echo "== m0-check (render + edit round-trip)"
node standalone/verify/m0-check.mjs

echo "== m1-shell-check (import / roles / grid / tabs / layouts / export)"
node standalone/verify/m1-shell-check.mjs

echo "== hardening-dom-check (migration / recovery / quota)"
# Needs linkedom from a shared location outside the repo, which a /tmp
# cleanup can empty (it did, Jul 29 2026, mid-run: the package directory
# survived with its files gone). Exit 2 means the dependency is missing,
# and under `set -e` that aborted the WHOLE suite as if a contract had
# broken. Skip with a warning like every other optional-dependency step -
# but never on a release run, where a silent skip would be the dangerous
# outcome.
if node standalone/verify/hardening-dom-check.mjs; then :; else
    st=$?
    if [ "$st" = "2" ] && [ "${PS_REQUIRE_R_PARITY:-0}" != "1" ]; then
        echo "WARN: linkedom unavailable - hardening-dom-check skipped"
        echo "      (cd /private/tmp/pandion-dom-smoke && npm install linkedom)"
    else
        exit "$st"
    fi
fi

echo "== accessibility-source-check (bypass routes / instructions)"
node standalone/verify/accessibility-source-check.mjs

echo "== numerical-ledger-check (ledger <-> code table <-> version state)"
node standalone/verify/numerical-ledger-check.mjs

# The feature probes, on whichever page PS_PAGE names. $1 is the label that
# prefixes each probe's header ("" for the source page, "dist: " for the
# built file).
PS_POOL_NOTES="$(mktemp -t ps-pool-notes.XXXXXX)"
export PS_POOL_NOTES
run_feature_probes() {
    if [ "${PS_JOBS:-auto}" = "1" ]; then
        for p in $FEATURE_PROBES; do
            echo "== $1$p"
            node "standalone/verify/$p.mjs"
        done
    else
        node standalone/verify/run-pool.mjs --label "$1" $FEATURE_PROBES
    fi
}
echo "== run-pool-selftest (the probe runner reports what it should)"
node standalone/verify/run-pool-selftest.mjs

a11y_evidence_root="${PS_A11Y_OUT:-planning/accessibility-standalone}"
export PS_A11Y_OUT="$a11y_evidence_root/source"
run_feature_probes ""

echo "== R reference canary (pinned known answers)"
# Runs BEFORE the fuzzer on purpose: if the installed R's answers have
# moved (the wilcox.test tie rule changed in R 4.6), the canary names
# the drift in one line instead of the fuzzer spraying a dozen
# mysterious tied-case failures against a moved reference.
if Rscript standalone/verify/stats-canary.R; then :; else
    st=$?
    if [ "${PS_REQUIRE_R_PARITY:-0}" = "1" ] || [ "$st" != "127" ]; then
        exit "$st"
    fi
    echo "WARN: Rscript unavailable - canary skipped"
fi
echo "== stats parity fuzzer (seeded R references vs the rendered widget)"
# Base R only (no jmvcore). The seed rotates daily; GB2_FUZZ_SEED replays
# a failure, GB2_FUZZ_N deepens a release run. Skipping is allowed only
# off release runs, mirroring the m1-parity rule.
if Rscript standalone/verify/stats-fuzz.R /tmp/gb2-stats-fuzz.json; then
    node standalone/verify/stats-fuzz-check.mjs /tmp/gb2-stats-fuzz.json
    node standalone/verify/stats-fuzz-guard-check.mjs /tmp/gb2-stats-fuzz.json
    # Shape statistics (box quartiles/whiskers, KDE, kde2d) against the
    # same R references, extracted straight from the engine source.
    node standalone/verify/stats-unit-parity.mjs /tmp/gb2-stats-fuzz.json
    # Computed-variable formula parity: every function in the formula
    # language against base R (ROUND matches R by ruling, Aug 2026).
    Rscript standalone/verify/formula-fuzz.R /tmp/gb2-formula-fuzz.json
    node standalone/verify/formula-fuzz-check.mjs /tmp/gb2-formula-fuzz.json
else
    if [ "${PS_REQUIRE_R_PARITY:-0}" = "1" ]; then
        echo "ERROR: stats-fuzz.R is required for a release" >&2
        exit 1
    fi
    echo "WARN: Rscript unavailable - stats parity fuzzer skipped"
fi
echo "== stats formatting seam (pure unit)"
node standalone/verify/stats-format-unit.mjs
echo "== small probabilities and directional tests"
if command -v Rscript >/dev/null 2>&1; then
    Rscript standalone/verify/stats-tail.R
    node standalone/verify/stats-tail-check.mjs
    node standalone/verify/stats-tail-check.mjs /tmp/pandion-stats-tail.json --min
    # The studentized range behind Tukey and Games-Howell, from a group of
    # two (df near 1) to thousands of rows: the rendered fuzzer shows three
    # decimals and its random groups stop at n = 50, so this is where the
    # raw probability is held, in the source and the compiled core.
    Rscript standalone/verify/stats-range.R
    node standalone/verify/stats-range-check.mjs
    node standalone/verify/stats-range-check.mjs /tmp/pandion-stats-range.json --min
    if python3 standalone/verify/stats-tail-thirdref.py &&
       python3 standalone/verify/stats-range-thirdref.py; then :; else
        st=$?
        if [ "$st" = "2" ] && [ "${PS_REQUIRE_R_PARITY:-0}" != "1" ]; then
            echo "WARN: scipy unavailable - tail third reference skipped"
        else
            exit "$st"
        fi
    fi
elif [ "${PS_REQUIRE_R_PARITY:-0}" = "1" ]; then
    echo "ERROR: R is required for tail validation" >&2
    exit 1
else
    echo "WARN: R unavailable - tail validation skipped"
fi
echo "== third statistical reference (scipy, optional locally)"
if python3 standalone/verify/stats-thirdref.py /tmp/gb2-stats-fuzz.json; then
    python3 standalone/verify/stats-thirdref-guard.py /tmp/gb2-stats-fuzz.json
else
    st=$?
    if [ "$st" = "2" ] && [ "${PS_REQUIRE_R_PARITY:-0}" != "1" ]; then
        echo "WARN: scipy unavailable - third reference skipped"
    else
        echo "ERROR: the third statistical reference is required for a release" >&2
        exit "$st"
    fi
fi

echo "== dist build + probes (single-file pandion-plots.html)"
bash standalone/build-dist.sh
echo "== XML-safe labels, editor round trips and SVG/PNG/PDF exports"
node standalone/verify/xml-export-check.mjs
PS_PAGE=standalone/dist/pandion-plots.html node standalone/verify/xml-export-check.mjs
echo "== artifact-parity-check (dist / hosted app / portable download)"
node standalone/verify/artifact-parity-check.mjs
echo "== electron-check (desktop wrapper around the dist artifact)"
# Opt-in per machine (cd standalone/electron && npm install); shows a real
# window for a few seconds. Exit 2 = electron not installed, skipped.
if node standalone/verify/electron-check.mjs; then :; else
    st=$?
    if [ "$st" = "2" ]; then
        echo "WARN: electron not installed - skipped"
    else
        exit "$st"
    fi
fi
echo "== eyedrop-electron-check (the desktop OS-wide dropper)"
# Same opt-in; drives the real pick overlay with a synthetic frame, so a
# small window flashes briefly. Exit 2 = electron not installed, skipped.
if bash standalone/verify/run-eyedrop-electron.sh; then :; else
    st=$?
    if [ "$st" = "2" ]; then
        echo "WARN: electron not installed - skipped"
    else
        exit "$st"
    fi
fi
PS_PAGE=standalone/dist/pandion-plots.html node standalone/verify/m0-check.mjs
PS_PAGE=standalone/dist/pandion-plots.html node standalone/verify/m1-shell-check.mjs
export PS_A11Y_OUT="$a11y_evidence_root/portable"
PS_PAGE=standalone/dist/pandion-plots.html run_feature_probes "dist: "

echo "== m1-parity (R expectations)"
if Rscript standalone/verify/m1-parity.R; then
    echo "== m1-parity-check (JS vs R channels)"
    node standalone/verify/m1-parity-check.mjs
    PS_PAGE=standalone/dist/pandion-plots.html node standalone/verify/m1-parity-check.mjs
    echo "== independent ANOVA package and precision references, all delivery paths"
    bash standalone/verify/anova-run.sh
    echo "== regression boundary references and interval guards"
    Rscript standalone/verify/fit-boundary.R
    node standalone/verify/fit-boundary-guard.mjs
    node standalone/verify/fit-boundary-check.mjs
    PS_PAGE=standalone/dist/pandion-plots.html node standalone/verify/fit-boundary-check.mjs
    echo "== direct LOESS curves, singular neighborhoods and compiled previews"
    Rscript standalone/verify/loess-direct.R
    node standalone/verify/loess-direct-guard.mjs
    node standalone/verify/loess-direct-check.mjs
    PS_PAGE=standalone/dist/pandion-plots.html node standalone/verify/loess-direct-check.mjs
    echo "== regression extensions and actual SVG exports"
    echo "== panel-specific scatter models, previews and exports"
    Rscript standalone/verify/facet-fit.R
    node standalone/verify/facet-fit-check.mjs --guard-selftest
    node standalone/verify/facet-fit-check.mjs
    PS_PAGE=standalone/dist/pandion-plots.html node standalone/verify/facet-fit-check.mjs

    Rscript standalone/verify/fit-export.R
    node standalone/verify/fit-export-unit.mjs
    node standalone/verify/fit-export-check.mjs /tmp/pandion-fit-export.json --guard-selftest
    node standalone/verify/fit-export-check.mjs
    PS_PAGE=standalone/dist/pandion-plots.html node standalone/verify/fit-export-check.mjs
    echo "== original-data precision (source, portable and Jamovi host)"
    Rscript standalone/verify/transport-precision.R /tmp/pandion-transport-precision
    node standalone/verify/transport-precision-check.mjs /tmp/pandion-transport-precision
    PS_PAGE=standalone/dist/pandion-plots.html node standalone/verify/transport-precision-check.mjs /tmp/pandion-transport-precision
    PS_TRANSPORT_HOST=jamovi node standalone/verify/transport-precision-check.mjs /tmp/pandion-transport-precision
else
    if [ "${PS_REQUIRE_R_PARITY:-0}" = "1" ]; then
        echo "ERROR: m1-parity.R is required for a release" >&2
        exit 1
    fi
    echo "WARN: m1-parity.R failed or R/jmvcore unavailable - parity skipped"
fi

# t3-44. Repeated Measures panels have no single R call to compare against
# (the module reaches RM panels through its crossed factor registry, not a
# facetVar role), so the expectation is R's own RM run on each panel's subset.
# t4-18. The level-order divergence is DECIDED (keep first-seen) and pinned
# here, because m1-parity.R declares explicit levels for every factor and is
# structurally incapable of seeing it.
echo "== level-order (R expectations, undeclared factor)"
if Rscript standalone/verify/level-order-render.R; then
    node standalone/verify/level-order-check.mjs
    PS_PAGE=standalone/dist/pandion-plots.html \
        node standalone/verify/level-order-check.mjs
else
    if [ "${PS_REQUIRE_R_PARITY:-0}" = "1" ]; then
        echo "ERROR: level-order-render.R is required for a release" >&2
        exit 1
    fi
    echo "WARN: level-order-render.R failed or R/jmvcore unavailable - skipped"
fi

echo "== rm-panels (R expectations, per panel)"
if Rscript standalone/verify/rm-panels-render.R; then
    echo "== rm-panels-check (JS faceted RM vs R per panel)"
    node standalone/verify/rm-panels-check.mjs
    PS_PAGE=standalone/dist/pandion-plots.html \
        node standalone/verify/rm-panels-check.mjs
else
    if [ "${PS_REQUIRE_R_PARITY:-0}" = "1" ]; then
        echo "ERROR: rm-panels-render.R is required for a release" >&2
        exit 1
    fi
    echo "WARN: rm-panels-render.R failed or R/jmvcore unavailable - skipped"
fi

if [ -s "$PS_POOL_NOTES" ]; then
    echo "== probes that needed a run by themselves"
    cat "$PS_POOL_NOTES"
fi
rm -f "$PS_POOL_NOTES"
echo "STANDALONE VERIFY: ALL GREEN"
