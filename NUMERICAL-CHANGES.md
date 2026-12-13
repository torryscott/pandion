# Numerical changes

Every release of Pandion Plots that changes a number the program
displays - a statistic, a computed value, a rounding - is recorded
here, newest first. A chart or table exported before the fix keeps the
old number forever; this ledger is how you find out whether a given
output could be affected.

How an output is traced to a row of this table:

- Exported SVG and PDF files carry the app version and a build stamp,
  for example `Pandion Plots 3.1.1 (build 2026-08-30T18:16Z 8efa502)`:
  the commit date and short sha of the code that produced them (an
  invisible leading comment in the SVG, the Creator property in the
  PDF). Compare the stamp's date with an entry's "live" date, or look
  the commit up in the repository.
- Every `.pand` project records the version and build that saved it
  and lists the ids of the entries below that the saving app already
  contained (`numericalChanges`). Opening a project in a newer app
  shows a one-time notice naming exactly the entries it has not seen,
  whatever the version numbers say.

The hosted app at pandionplots.com deploys ahead of tagged releases,
so a fix can be live there before the version number below ships to
the desktop app and jamovi module. That is why the version alone is
not the identity: two files saved under the same version can differ
in what they computed, and the build stamp and id list are what tell
them apart. The "live on the web app" date is when the fix reached
the hosted page.

## v3.3.1 (unreleased; deployment dates noted per change)

**The 95% interval for d, g and dz inverts the noncentral t distribution.** <!-- ledger: effect-size-ci-noncentral-t -->
The interval printed beside Cohen's d, Hedges' g and dz (full APA
brackets, the Compare pairs focus card) used a large-sample normal
approximation, which is too narrow for small samples: with two per group
it covered zero only 88.7% of the time under the null instead of 95%
(the outside publication audit's PUB-06). It now inverts the noncentral t
distribution of the t statistic the effect rescales, exact under
normality for d on a pooled SD and for dz, as R's MBESS does: two per
group, d = -5.66 now reads [-11.15, -0.35] (was [-10.04, -1.27]); three
paired cases, dz = 3.00 reads [0.14, 5.94]. g takes d's limits times the
same small-sample factor. Beside Welch's t with unequal groups (the
average-variance d) the Welch t and df are inverted and rescaled to d,
an approximation. The effect sizes themselves do not change. Affects:
effect-size intervals on brackets, in Compare pairs and in exports, both
hosts. Implemented 2026-12-13, Torry's decision. Not yet live on the web
app.

**One-tailed brackets are tested two-tailed under Tukey, Games-Howell and Dunnett.** <!-- ledger: directional-under-studentized-range -->
Tukey, Games-Howell and Dunnett adjust from the size of the test
statistic, so their adjusted p is two-sided. A bracket set to a one-
tailed test under one of them printed that two-sided p and called it
one-tailed: with A below B, "A > B" read p = .037, one-tailed, where the
directional p is .982 (the outside publication audit's PUB-01). Under
these corrections a bracket is now tested two-tailed: the label drops
"one-tailed", the readout's raw p is the two-sided one, the Tails menu
shows Two-tailed with a note, and the saved one-tailed choice returns
with None, Bonferroni, Holm or FDR. The adjusted p values printed do not
change. Affects: brackets with a one-tailed Tails setting under Tukey,
Games-Howell or Dunnett, both hosts. Implemented 2026-12-13. Not yet live
on the web app.

**A comparison across two panels pools the cells of both panels.** <!-- ledger: cross-panel-pooled-both-panels -->
With Compare pairs on Every pair, across panels too, and a correction
on with Test left on Auto, a pair whose two cells sit in different
panels ran a pooled t on the error term of the LEFT panel's cells
alone. The same two samples then gave t = -7.00 (p < .001) or t = 0.44
(p = .670) depending only on which panel came first. Such a pair now
pools every cell of both panels (a one-way ANOVA error term over them),
so its t, df and p are the same in either order: in the outside
method audit's example df 16 and p .541 for both. Pairs within one
panel are unchanged. Affects: cross-panel rows of Compare pairs and
brackets placed from them, Compare Groups with panels, both hosts.
Implemented 2026-12-13. Not yet live on the web app.

**Placed brackets keep the correction family of the table they came from.** <!-- ledger: placed-brackets-table-family -->
Placing some rows of Compare pairs used to correct only the placed
brackets among themselves, so one placed pair of three became a family
of one: A vs B with raw p .029 showed a star on the chart, in exports
and after reopening while the table beside it gave Holm p .088. A
placed bracket now takes its adjusted p from the table's whole family
(the Comparisons to show scope it was placed from; brackets placed
before this change take the smallest scope that lists them all), under
Bonferroni, Holm, FDR, Tukey, Games-Howell and Dunnett. Hand-drawn
brackets and Correct set to None are unchanged. Affects: on-chart
labels, stars and exports of placed brackets under a correction, both
hosts. Implemented 2026-12-13. Not yet live on the web app.

**The repeated-measures Omnibus chooses its sphericity correction by epsilon.** <!-- ledger: rm-sphericity-automatic -->
The within-subject rows of a repeated-measures or mixed ANOVA were
always Greenhouse-Geisser corrected. That estimate of epsilon runs low
when sphericity nearly holds, so with few subjects the test corrected
when nothing was wrong (in a simulation with four conditions and ten
subjects it flagged 3.4% of null effects at .05), and it could never
show the uncorrected row jamovi prints by default. The correction is
now a saved choice on the Omnibus tab, and its default, Automatic,
follows the textbook rule: Huynh-Feldt when the Greenhouse-Geisser
epsilon is above .75, Greenhouse-Geisser at .75 or below. Where
epsilon is above .75 the degrees of freedom are slightly larger and p
slightly smaller than before (at epsilon .817: df 1.71, 53.12 where
1.63, 50.68 was shown), and where Huynh-Feldt's epsilon reaches 1
nothing is corrected (df 2, 62 where 1.92, 59.47 was shown). At .75
and below nothing changes; F and partial eta squared never change;
two conditions were never corrected. Choosing Greenhouse-Geisser on
the Omnibus tab gives the old numbers. A project saved before this
change (its saved list of changes lacks this entry) reopens on
Greenhouse-Geisser, the correction it was computed with, so its df and
p do not move (Torry's ruling, Dec 13 2026, after an outside method
audit found a saved p of .053 reopening as .048); Automatic applies to
charts made from then on, and the Omnibus tab can switch an old chart
to it. Checked against jamovi's
Repeated Measures ANOVA under each of its three corrections on four
datasets, a mixed design among them (`stats-judgment-check`,
`spher-unit`). Affects: the Omnibus tab, the repeated-measures ANOVA
bracket and a placed stat box on Repeated Measures charts with three
or more conditions, both hosts. Implemented 2026-11-21. Not yet live
on the web app.

## v3.3.0 (released 2026-11-14; deployment dates noted per change)

**Automatic histogram bins no longer add a last bin for the largest value alone.** <!-- ledger: histogram-auto-bins-top-edge -->
With automatic bins on data that is not all whole numbers, the bin
width is the range divided by the target number of bins, and edges were
laid down until one passed the maximum. The last target edge lands
exactly on the maximum, so one more bin was added, holding only the
largest value (or values tied at it): eight values drew seven bins, the
top one a lone bar, and the axis ran one bin past the data. The edges
now stop at the maximum, which belongs to the bin below it. The
histogram shows the target number of bins, and the Frequency table's
top two intervals become one whose count is their sum; every other
interval, count and percent is unchanged. Whole-number data and a bin
count or width set by hand were never affected. Checked by counting
bins and values on the review's eight-value sample
(`stats-judgment-check`). Affects: histograms and the Frequency table
tab on Distribution, both hosts, automatic bins on non-integer data.
Implemented 2026-11-11. Live on the web app 2026-11-14.

**A group with a single value joins the pooled comparisons, as in jamovi's post hoc.** <!-- ledger: cg-single-value-group-pooled-pairs -->
On Compare Groups, a pooled correction (Tukey, Dunnett, or Bonferroni,
Holm or FDR with Test on Auto) runs each pair on the one-way ANOVA's
error term, which needs only the two means. The engine still required
the pair's own two-group t first, so a group holding one value (or a
pair with no spread of its own) had no row, although jamovi's post hoc
lists it. With groups of 2, 3 and 1 only one of three comparisons
appeared, and because the family was that one row, its adjusted p was
too small: .076 under Bonferroni and Holm where jamovi's table of three
gives .228 and .091. Those pairs are now computed on the pooled term and
listed, and the family counts them. With no correction, or under
Games-Howell, such a group still has no test of its own, and the
Compare pairs footnote now names it. Checked against jamovi's ANOVA post
hoc (`stats-judgment-check`; the rendered fuzzer's pooled reference
covers one-observation groups). Affects: brackets and Compare pairs
under a pooled correction on Compare Groups, both hosts, only when a
group has a single value or two compared groups have no spread.
Implemented 2026-11-11. Live on the web app 2026-11-14.

**Eta squared and omega squared on factorial designs divide by the ANOVA table's own total, as jamovi's do.** <!-- ledger: anova-effect-size-table-total -->
On the Omnibus tab of a Compare Groups chart with two or three factors,
eta squared and omega squared divided each term's sum of squares by the
data's total sum of squares. jamovi's ANOVA divides by the sum of the
table's own rows (every term's Type III sum of squares plus the
residual). The two are the same number on a one-way design and on any
design with equal cell sizes; with unequal cell sizes Type III rows do
not add up to the total and the values differed: a 2 x 3 design with
cells of 3 to 12 showed eta squared .22, .01 and .06 where jamovi's
table shows .29, .01 and .08, and omega squared .19 and .04 where
jamovi shows .25 and .05. Both now use the table's total. F, df, p and
partial eta squared are unchanged, as are one-way and repeated-measures
tables. Checked against jamovi's ANOVA on the same data
(`stats-judgment-check`; the statistics probe's unbalanced two-way
reference uses the same total). Affects: the eta squared and omega
squared columns of the Omnibus tab on Compare Groups with a Group By or
a Panels variable, both hosts, unequal cell sizes only. Implemented
2026-11-11. Live on the web app 2026-11-14.

**Frequencies Pairwise counts a two-category outcome once, so Holm no longer doubles its p.** <!-- ledger: freq-pairwise-two-category-once -->
On a grouped Frequencies bar chart whose outcome has exactly two
categories, the Pairwise tab listed each pair of groups twice ("Improved:
Drug vs Placebo" and "Not improved: Drug vs Placebo"). The two
proportions of a pair add to 1, so these are one test whose z differs
only in sign, but Holm counted two and doubled the adjusted p: a 2 x 2
table of 30/20 against 18/32 read .033 in the Holm column while the
chi-square on the same table, and the pair's own z test, give .016. Each
pair of groups is now listed once, for the first category, and Holm's
family is the number of real tests. Outcomes with three or more
categories are unchanged. Raw p values, z and the difference in
proportions are unchanged everywhere. Checked against jamovi's
Contingency Tables and R's `prop.test` (`stats-judgment-check`; the
rendered fuzzer's two-category reference lists each pair once).
Affects: the Holm column and the significance tally of the Statistics
panel's Pairwise tab on Frequencies, both hosts, two-category outcomes
only. Implemented 2026-11-11. Live on the web app 2026-11-14.

**Survey item means, their intervals and alpha use the responses' own numbers.** <!-- ledger: likert-means-own-codes -->
On a Likert / Survey chart whose responses are numbers, item means,
their t intervals and Cronbach's alpha were computed on each response's
position among the values that occur (1, 2, 3, ...), not on the number
itself. Items coded 0 to 4 printed every mean exactly one too high
(3.03 where the data's mean is 2.03), and a level nobody chose
compressed the scale: items coded 1 to 5 with no 3 chosen printed 2.57
where the mean is 3.05, could change the order of two items, and moved
alpha (.68 where it is .66). Reverse scoring reflected around 1 and the
number of levels; it now reflects around the lowest and highest
response value. A battery of number columns also reads in ascending
order in jamovi even when the first item never used one of the values.
Responses stored as text have no numbers of their own and keep the
1, 2, 3 coding, unchanged. Checked against jamovi's Descriptives and
Reliability Analysis on the same data (`stats-judgment-check`); the R
side and the app's own data code are held equal by the parity check.
Affects: the Item means tab, the means chart's dots and intervals, mean
sorting, and Reliability, in both hosts, for numeric responses that are
not coded 1 to k with every level used. Implemented 2026-11-11. Live on the
web app 2026-11-14.

**Bonferroni, Holm and FDR keep a test picked by hand as each pair's own test.** <!-- ledger: corrections-follow-test-menu -->
Since 3.2.0 every correction but Games-Howell ran each Compare Groups
pair on the one-way ANOVA's pooled error term, to match jamovi's ANOVA
post hoc, and it did so even when Test was set to Welch's t or Student's
t by hand. Pooling assumes the groups share one spread: with SDs of 1.5,
2.4 and 7.2 (n = 8, 20, 40) one pair read p = .273 under Holm where its
own Welch test gives .002 (Holm .004). Tukey and Dunnett still pool,
because their math needs one error term, and Bonferroni, Holm and FDR
still pool while Test is left on Auto, so those numbers are unchanged
and still match jamovi line for line. With Welch's or Student's t picked
by hand, the statistic, the unadjusted p, the adjusted p and Cohen's d
under Bonferroni, Holm or FDR are now that pair's own two-group values.
Checked against R's `pairwise.t.test` and `p.adjust`
(`stats-judgment-check`, and the rendered fuzzer's new reference for
Holm over each pair's Welch test). Affects: brackets and Compare pairs
on Compare Groups, both hosts, only where Test was changed from Auto
and Correct is Bonferroni, Holm or FDR. Implemented 2026-11-11. Live on the
web app 2026-11-14.

**Tukey and Games-Howell adjusted p values are accurate for large samples and for groups of two.** <!-- ledger: ptukey-df-scaled-grid -->
The studentized-range integral behind Tukey HSD and Games-Howell
adjusted p averaged over the error-SD estimate on a grid fixed between
0.001 and 4 times the true SD, whatever the degrees of freedom. From
about 150 error df up, the weight is a spike narrower than the grid
spacing and the sum missed it: the adjusted p was off by up to 0.004 at
df 200, 0.02 at df 300, 0.06 at df 450 and 0.18 at df 1000 (two groups
of 300: .298 shown where R's TukeyHSD gives .198; three groups of 334:
.008 shown where R gives .039). Above df 1000 the infinite-df range
stood in, off by up to 0.0007 just past the switch. Below df 2 (a group
of two observations) the grid stopped short of the far tail: 0.00006
high at df 1, enough to show a Games-Howell .106 beside a Welch .105
for the same two groups, where the two are the same test. Between df 2
and 100 the old values were within 0.00002 and change at three decimals
only on a rounding edge. The integral now runs on a grid scaled to the
degrees of freedom, with a double-precision normal CDF. It is held to
the exact t probability for two groups within 1e-11, and to references
checked by both R and SciPy within 1e-9 for three to six groups, from
df 1 to 50,000 (`stats-range-check`, source and compiled bundle); the
rendered fuzzer gained three large-sample sets. Affects: brackets and
Compare pairs under Tukey or Games-Howell on Compare Groups, and Tukey
on Repeated Measures, in both hosts, wherever the error df is above
about 150 or below 2. Implemented 2026-11-10. Live on the web app 2026-11-14.

## v3.2.0 (released 2026-10-29; deployment dates noted per change)

**Compare Groups comparisons run on the ANOVA's pooled error term under a correction.** <!-- ledger: cg-posthoc-pooled-error-term -->
With Tukey, Dunnett, Bonferroni, Holm or FDR selected, every independent-t
bracket and every Compare pairs row runs its statistic and unadjusted p
(and, under Tukey or Dunnett, its confidence interval) on the one-way
ANOVA's pooled error term over every group in the panel: the same term
the adjusted p rests on, and what jamovi's ANOVA post hoc table prints in
its uncorrected column, so a row never mixes two error terms. Under any
pooled correction Cohen's d and Hedges' g divide by the model's pooled SD.
Before this a row kept the pair's own Welch or Student t, p and d under
every correction, and under Tukey or Dunnett that sat beside an adjusted
p computed on the pooled term. Games-Howell still runs each pair as
Welch's t, and with Correct set to None each pair stays its own two-group
test with its own d. Affects: significance brackets and the Statistics
panel's Compare pairs table on Compare Groups charts in both hosts.
Checked against R by the stats probe (the Tukey, Dunnett and None
fixtures) and by the parity fuzzer's pooled family. Implemented
2026-10-22 and 2026-10-26. Live on the web app 2026-10-27.

**Corrected repeated-measures comparisons use the subjects complete across every occasion.** <!-- ledger: rm-posthoc-complete-subjects -->
On a Repeated Measures chart without a Group By variable, with a
correction on (Tukey, Holm, Bonferroni or FDR), every paired comparison
runs on the subjects complete across every visible occasion of its
panel, statistic, unadjusted p and adjusted p alike: jamovi's RM ANOVA
post hoc rule, so a row never mixes two subject sets. Before this each
pair's test used everyone who had both of its occasions, so the rows of
one family could rest on different subjects when an occasion was
missing. With Correct set to None a bracket stays a paired test on
everyone who has both occasions, jamovi's Paired Samples T-Test. Tukey
itself is new on these charts: each pair's paired t over the complete
subjects, judged by the studentized range with k = the number of
occasions. The readout says how many subjects were complete and how many
a missing occasion left out. Affects: brackets and Compare pairs on
Repeated Measures charts in both hosts; a chart with no missing occasion
is unchanged. Checked against R on a fixture with a missing occasion
(the listwise raw and Holm values under a correction, the pairwise
paired p under None). Implemented 2026-10-21. Live on the web app
2026-10-27.

**Tukey and Games-Howell adjusted p values are accurate at extreme statistics with very small degrees of freedom.** <!-- ledger: ptukey-extreme-tail -->
The studentized-range integral behind Tukey HSD and Games-Howell
adjusted p integrated over a fixed 80-node grid. Ordinary inputs matched
R and SciPy to six or seven figures, but with a very large q at tiny df
the whole tail fell between a few nodes: 0.8% low at q 24.3, k 4,
df 3.17; 26% high at q 50, k 6, df 2.5; 14 times low at q 100, k 4,
df 3, against SciPy's studentized_range. The grid now scales with q,
and the checked inputs, ordinary ones included, match SciPy to four
figures. Affects: brackets and Compare pairs under Tukey or Games-Howell
in both hosts, only where the statistic is extreme and the degrees of
freedom tiny. Implemented 2026-09-17. Live on the web app 2026-10-04.

**Faceted histograms draw every panel on one set of bin edges.** <!-- ledger: facet-histogram-shared-bins -->
With automatic bins each panel sized its bins from its own values while
the value axis was sized from the pooled bins, so a smaller panel's
wider, taller bars were clamped flat at the axis ceiling when a
histogram moved into panels. Every panel's bars and normal curve now
take their edges from the whole chart, the edges the axis and the
Statistics panel's frequency table already used, so the drawn bars
agree with that table. Affects: faceted histogram and histogram +
density charts in both hosts; the frequency table itself is unchanged.
Implemented 2026-10-08. Live on the web app 2026-10-08.

## v3.1.2 (released 2026-09-13; deployment dates noted per change)

**Factorial and repeated-measures ANOVA preserve small residual variation.** <!-- ledger: anova-residual-stability -->
Subtraction of large fitted, subject or occasion sums could erase small real
error variance, refusing valid tests or changing F statistics and corrected
p-values. The shared renderer now computes factorial error within cells and
repeated-measures error from occasion differences and directly centered residuals.
Greenhouse–Geisser epsilon uses normalized residual cross-products. Two-/three-
factor Type III, pure repeated-measures, and mixed models with one/two between
factors are covered by independent `car::Anova` and 80-digit reference calculations.
Applies to standalone and Jamovi output. Implemented 2026-09-06; not deployed. Live on the web app 2026-09-13.

**Crossed repeated-measures input retains numeric precision in R.** <!-- ledger: rm-crossed-numeric-precision --> The R reshape
converted numeric observations to text and back, rounding values before they
reached the chart. Around a large response origin this changed the differences
used by mixed ANOVA. Numeric columns now bypass text formatting; factor labels
still parse as before. Exact original-observation checks cover the real R analysis
path. Implemented 2026-09-06; not deployed. Verification scope and tolerances are
recorded in [ANOVA validation](docs/ANOVA-VALIDATION.md). Live on the web app 2026-09-13.

**Faceted scatter models use each panel's own observations.** <!-- ledger: facet-fit-populations --> Fits and bands
previously pooled groups across panels while the displayed correlations and
linear equations used facet × group cells. With y = x in North and y = −x
in South, both panels could draw a pooled horizontal fit despite reporting
slopes +1 and −1. R and standalone now compute fits, intervals, data ellipses
and linear-model standardized residuals within each facet × group cell.
The shared renderer filters by that identity, and compiled fit previews and
edge extensions use the same cells. Legacy untagged pooled fit records are
recomputed before display; unscoped ellipses/statistics cannot bleed into a
panel. Missing facet values and unavailable fits do not borrow another panel's
model. Literal facet/group names use collision-safe identities. Implemented
2026-09-06; not deployed. Live on the web app 2026-09-13.

**Undefined scatter statistics remain unavailable.** <!-- ledger: scatter-stats-unavailable --> R can send null r/p values
for a panel with a constant predictor. JavaScript's coercing `isFinite(null)`
allowed a null r to crash formatting and a null p to display as `p < .001`.
The scatter statistics formatter now requires finite numbers and displays a
dash for unavailable r or p. With a polynomial or LOESS curve selected, the
exported linear equation and linear R² are explicitly labeled as linear
statistics. Their underlying estimates remain linear. Implemented 2026-09-06;
not deployed. Live on the web app 2026-09-13.

**Extended regression curves and confidence bands now evaluate the fitted model.** <!-- ledger: fit-extension-evaluates-model -->
“Extend to plot edges” previously prolonged the first and last polyline slopes.
That drew straight tails for quadratic/cubic curves and extrapolated interval
edges without evaluating the fitted-mean uncertainty. The shared renderer now
predicts additional x positions using the group's observations and the selected
polynomial degree and confidence level. Every supplied observed-range vertex
must match the recomputed model before extension; stale or unsupported fits
retain their supplied range. Missing confidence bands are never invented.
The geometry is clipped before serialization so invisible vertices cannot
inflate PDF/PNG export dimensions; separate visible curve segments are retained.
Affects both standalone and Jamovi rendering. Implemented 2026-09-05; not deployed. Live on the web app 2026-09-13.

**Literal scatter group names remain visible.** <!-- ledger: literal-group-names --> Names such as `constructor`,
`__proto__` and `toString` could collide with inherited JavaScript properties
in the renderer's hidden-group lookups, suppressing observations or fits.
Those lookups now have no inherited properties. Independent rendered/exported
regression fixtures verify that these groups' observations and fits remain
present. Implemented 2026-09-05; not deployed. Live on the web app 2026-09-13.

**Very narrow axes no longer loop forever when a tick increment rounds away.** <!-- ledger: axis-tick-loop-guard -->
At a nonzero offset, a positive increment smaller than floating-point spacing
can satisfy `value + step === value`. Tick generation now stops on that
condition and rejects invalid/non-finite inputs. This prevents the reproduced
hang around y = 7 with a step of 1e-16; it does not certify all extreme-axis
label formatting or every possible custom tick density. Implemented 2026-09-05;
not deployed. Live on the web app 2026-09-13.

**Standalone LOESS curves now follow R's direct-surface convention.** <!-- ledger: loess-direct-surface -->
The old calculation rounded the neighbor count, over-inflated the radius at
spans above one, and used unscaled normal equations. A 31-point fixture at
span 0.5 differed from R's direct curve by as much as 0.00608951; changing x
units to 1e-6 could remove the curve entirely. The local fit now uses scaled
weighted QR, with the neighborhood size and radius of R's direct implementation.
If any requested local quadratic is singular, that group's whole curve is
withheld with an explanation, instead of silently substituting a weighted mean
or joining across missing predictions. The shared preview uses the same curve,
clears stale fits when a new fit is unavailable, and handles literal group
labels such as `__proto__`. Approximate confidence bands have been removed
from the preview helpers; standalone LOESS remains curve-only. Jamovi's final
R-generated curve and interval still use its default interpolated surface,
which can differ from the direct curve. Independent references cover 75 cases
and observed-range SVG geometry. Implemented 2026-09-05; not yet deployed. Live on the web app 2026-09-13.

**Small t-test and ANOVA probabilities no longer round prematurely to zero.** <!-- ledger: direct-tail-probabilities -->
Subtracting a CDF rounded to one erased representable small probabilities.
For example, the two-sided probability at t = 100 with 30 degrees of freedom
was zero instead of approximately 1.9846118e-39. Welch, Student and paired
t tests now evaluate the appropriate tail directly, including directional
tests. One-way, factorial, repeated-measures and mixed ANOVA use the direct
F survival probability; the scatter correlation preview uses the same t-tail
correction. The incomplete-beta continued fraction also converges more
tightly. Tail-specific R and SciPy comparisons use relative tolerances so an
incorrect zero cannot pass merely because p is small. This verifies the tail
calculation; it does not settle each ANOVA design's separate methodological
review. Affects: shared client-side statistics in both hosts. Implemented
2026-09-05; not yet deployed. Live on the web app 2026-09-13.

**Jamovi LOESS confidence bands use residual degrees of freedom.** <!-- ledger: loess-band-residual-df --> The band
previously used the fitted smoother's equivalent number of parameters
(`enp`) in its t critical value. It now uses `predict.loess(..., se = TRUE)$df`,
the residual degrees of freedom intended for that interval. On the permanent
100-point regular-grid example at span 0.75 and 95% confidence, the old band
was approximately 35% wider. The fitted Jamovi curve is unchanged. Standalone
LOESS continues to omit confidence bands. Earlier comparisons of standalone
band approximations against the incorrect R-side band are superseded.
Implemented 2026-09-05; not yet deployed. Live on the web app 2026-09-13.

**Polynomial fits preserve their meaning when measurement units change.** <!-- ledger: polynomial-scaled-qr -->
The standalone and shared preview now fit a scaled QR basis instead of raw
normal equations. Quadratic and cubic curves could previously disappear
when x values were rescaled to units around 1e-6. Independent R comparisons
cover degree 1–3, small/large units, offsets, tied predictors, response scales,
rank deficiency and prediction grids within and beyond the observed range.
At exactly degree + 1 observations, the curve is retained but its undefined
confidence band is omitted in both hosts. Standalone previously invented
one residual degree of freedom; Jamovi supplied non-finite endpoints and
the shared preview dropped the curve. Implemented 2026-09-05; not deployed. Live on the web app 2026-09-13.

**Constant observations no longer acquire artificial variance.** <!-- ledger: constant-sample-zero-variance --> Repeated
floating-point addition could give identical observations slightly different
means at different sample sizes. For example, groups of 47 and 31 copies of
`0.000001` incorrectly produced Welch `t(60.32) = -8.36` despite containing
exactly the same value. Constant samples now retain their exact mean and zero
variance, and undefined Welch, Student and paired t tests are unavailable.
Affects: shared client-side statistics in standalone and Jamovi, and the
standalone numeric core. Small real differences are preserved; this uses exact
equality, not an arbitrary near-zero cutoff. Implemented 2026-09-05;
not yet deployed. Live on the web app 2026-09-13.

The standalone formula engine had the same issue independently: `VSD` on a
constant column could produce an artificial nonzero result, and
`(x - VMEAN(x)) / VSD(x)` could yield values near +1 or -1 instead of missing.
`VMEAN`, `VSD` and row-wise `MEAN` now preserve constant inputs exactly;
undefined constant-column z scores remain missing. Existing computed columns
recalculate on reopen under the precision migration described below.

**Charts and statistics preserve source-data precision in both hosts.** <!-- ledger: full-precision -->
The R-to-widget JSON transport, standalone payload builders and immediate
chart previews previously rounded numbers to ten significant digits. Values
such as `10000000001, 10000000002, 10000000003` became indistinguishable,
so Descriptives reported SD 0 instead of 1. Other tightly spaced values
could acquire artificial variance, ties or altered paired differences.
R now serializes 17 significant digits and JavaScript keeps the original
doubles, including in summaries, preview calculations and reshape averages.
Affects: client-side statistics, plots and error bars in both standalone and
Jamovi when data required more than ten significant digits. Reopened charts
recompute; previously exported figures and tables retain their old values.
Regression checks cover exact R-to-JS doubles, offset and scale variants,
multiple analyses and preview/echo behavior. Implemented 2026-09-05;
not yet deployed. Live on the web app 2026-09-13.

**Standalone computed columns retain full numeric precision.** <!-- ledger: computed-columns-full-precision --> Previously,
results were stored at ten significant digits before another formula read
them. With `x = 10000000000`, `a = x + 1`, and `b = a - x`, that made
`b` zero; it is now one, matching the direct expression `(x + 1) - x`.
Numeric-to-text formula functions retain the same stored precision.
Affects: standalone computed columns, dependent formulas, and analyses
using those columns, including the web and desktop builds. This does not
change Jamovi's computed-column engine. The separate transport correction
is described above. Older projects recalculate with a notice; saved
files are untouched until saved again. New `.pand` files use wrapper
format 3 / snapshot 5 so older readers refuse them. Implemented 2026-09-05;
not yet deployed. Live on the web app 2026-09-13.

**Standalone ROUND handles extreme decimal places.** <!-- ledger: round-extreme-decimals --> For example,
`ROUND(1, -309)` is now zero instead of one. Small numbers can be rounded
to more than 308 decimal places without overflowing the scaling factor.
The regression roster compares these cases, negative values, subnormals,
and fractional digit arguments against base R. Implemented 2026-09-05;
not yet deployed. Live on the web app 2026-09-13.

**ROUND ties now match R (half to even).** <!-- ledger: round-half-even -->
`ROUND(2.5)` is 2, `ROUND(3.5)` is 4, `ROUND(-1.5)` is -2, and
`ROUND(2.675, 2)` is 2.67, exactly as R and jamovi print them. The old
behavior rounded halves up (and toward positive infinity on negatives,
matching neither R nor Excel). Affects: computed variables using ROUND
on values that are exact halves at the requested digit; reopened
projects recompute, so such a column can shift by one final digit.
Live on the web app 2026-08-30.

**Mann-Whitney exact p-values are correct at larger samples.** <!-- ledger: mwu-exact-large-n -->
The exact-p computation overflowed past roughly 30 observations per
group; in strongly separated groups the displayed p could be wrong
by many orders of magnitude (for example, 2.5e-19 displayed as a
much larger value). Rebuilt on a probability-space recurrence and
verified against R across the full range. Affects: Mann-Whitney U
p-values in Compare pairs and significance brackets when both groups
were larger than about 30 and the separation was extreme. Live on
the web app 2026-08-29.

**Spearman p-values use R's exact algorithm.** <!-- ledger: spearman-as89 -->
The client computation used a t approximation where R uses the AS 89
algorithm (exact permutation to n = 9, Edgeworth expansion beyond);
some p-values differed at display precision (for example .504 vs
.503). Affects: Spearman p in the Scatter and Correlation Matrix
statistics panels. Live on the web app 2026-08-29.

## How this ledger is maintained

A change lands here in the same commit that changes the number, with
the affected surfaces named, a stable id (the `<!-- ledger: ... -->`
comment on its first line, which is the name the app records in every
saved project), the date it went live on the web app, and the fix
verified against base R by the statistics parity net (which compares
its covered statistical results against R on gate runs and relevant
pushes).
The same entry is added to `NUMERICAL_CHANGES` in
`standalone/js/ps-shell.js`, and
`standalone/verify/numerical-ledger-check.mjs` holds the two in
agreement: same ids, each entry's `since` equal to its section's
version. A section newer than the shipped version is marked
"(unreleased; ...)" and there is only ever one such section, the next
version bump; a release cannot be cut while the ledger still calls
its version pending (`scripts/release-version.mjs set` flips the
marker to "released"). When a project saved by an older build is
opened after a change on this ledger, the app shows a one-time notice
naming what was recomputed.
