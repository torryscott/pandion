# Points on the plot edge - renderer (Dec 2026).
# A point whose value sits exactly on an end of the value axis used to be
# sliced in half by the categorical data clip (a 1-5 rating pinned to Max
# 5, or any 0 on an axis that starts at 0). These pages put points on
# both edges, in both orientations, beside a truncated bar and a point
# just past the range, for edgepoints-check.mjs.
# Env: GB2_EDGE_OUT (default /tmp/gb2-edgepoints)  GB2_BUNDLE=min|source
ok <- requireNamespace("jmvcore", quietly = TRUE)
if (!ok) { cat("jmvcore not available\n"); quit(status = 2) }
suppressWarnings(suppressMessages({
    library(jmvcore); library(R6)
    source("R/palette_library.R"); source("R/style_library.R")
    source("R/utils.R"); source("R/gb_family_core.R")
    source("R/spec_explode.R"); source("R/widget.R")
    for (m in c("plotbuilder", "rmplotbuilder")) {
        source(sprintf("R/%s.h.R", m)); source(sprintf("R/%s.b.R", m))
    }
}))
BUNDLE <- Sys.getenv("GB2_BUNDLE", "source")
jsfile <- if (identical(BUNDLE, "min")) {
    "inst/widget/graphbuilder2.min.js"
} else {
    "inst/widget/graphbuilder2.js"
}
.gb2_widget_js <- function()
    paste(readLines(jsfile, warn = FALSE, encoding = "UTF-8"), collapse = "\n")
.gb2_widget_js_hash <- function() ""
environment(graphbuilder2_html) <- globalenv()

OUT <- Sys.getenv("GB2_EDGE_OUT", "/tmp/gb2-edgepoints")
dir.create(OUT, showWarnings = FALSE, recursive = TRUE)
Sys.setenv(R_USER_CONFIG_DIR = file.path(OUT, "config"))

getC <- function(res) tryCatch(res$widget$content,
    error = function(e) res$widget$.__enclos_env__$private$.content)
writeOne <- function(name, obj) {
    con <- file(file.path(OUT, paste0(name, ".html")), open = "wb")
    writeLines('<meta charset="utf-8">', con, useBytes = TRUE)
    writeLines(getC(obj), con, useBytes = TRUE); close(con)
    cat("wrote", name, "\n")
}
cspec <- function(...) as.character(jsonlite::toJSON(list(...), auto_unbox = TRUE))

set.seed(3)
lk <- data.frame(
    x = rep(c("Freshman", "Senior"), each = 30),
    y = c(sample(1:5, 30, TRUE, prob = c(.05, .1, .2, .3, .35)),
          sample(1:5, 30, TRUE, prob = c(.02, .05, .13, .3, .5))))
pin15 <- cspec(yMin = 1, yMinOverride = TRUE, yMax = 5, yMaxOverride = TRUE)
cg <- function(name, data, gt, spec, ...)
    writeOne(name, plotbuilder(data = data, xvar = "x", yvar = "y",
        groupVar = NULL, facetVar = NULL, graphType = gt,
        showDataPoints = TRUE, chartSpec = spec, ...))

# The student's chart: a 1-5 rating with the axis pinned to 1-5.
cg("e_bar_15", lk, "bar", pin15)
# The same with the axis break off, so the 1s sit on the bottom edge too.
cg("e_bar_15_nobreak", lk, "bar",
   cspec(yMin = 1, yMinOverride = TRUE, yMax = 5, yMaxOverride = TRUE, yAxisBreak = FALSE))
cg("e_dot_15", lk, "dot", pin15)
cg("e_box_15_h", lk, "box",
   cspec(yMin = 1, yMinOverride = TRUE, yMax = 5, yMaxOverride = TRUE,
         chartOrientation = "horizontal"))
# No settings at all: an automatic axis starts at 0, so every 0 sits on it.
z <- data.frame(x = rep(c("A", "B"), each = 30),
    y = c(sample(0:4, 30, TRUE, prob = c(.4, .3, .15, .1, .05)),
          sample(0:4, 30, TRUE, prob = c(.3, .3, .2, .1, .1))))
cg("e_bar_zero", z, "bar", "")
# Max pinned BELOW the bar heights: the bars and error bars must still
# stop flush at the edge, the points at 3 draw whole, and the points at
# 4 and 5 are out of range and stay hidden.
cg("e_bar_trunc", lk, "bar", cspec(yMax = 3, yMaxOverride = TRUE))
# One value exactly on the edge and one just past it.
jo <- data.frame(x = rep(c("A", "B"), each = 6),
    y = c(5, 4.2, 3.1, 2.4, 3.3, 4.0, 5.03, 4.4, 3.6, 2.8, 3.9, 4.1))
cg("e_justout", jo, "bar", cspec(yMax = 5, yMaxOverride = TRUE))
# Repeated Measures shares the clip.
set.seed(5)
rm <- data.frame(t1 = sample(1:5, 25, TRUE, prob = c(.1, .2, .3, .2, .2)),
                 t2 = sample(1:5, 25, TRUE, prob = c(.05, .1, .2, .3, .35)),
                 t3 = sample(1:5, 25, TRUE, prob = c(.02, .05, .1, .33, .5)))
writeOne("e_rm_15", rmplotbuilder(data = rm, measures = c("t1", "t2", "t3"),
    bs = NULL, betweenVar = NULL, graphType = "line", showDataPoints = TRUE,
    chartSpec = pin15))
