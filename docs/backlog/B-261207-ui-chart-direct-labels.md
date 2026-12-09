---
id: B-261207-ui-chart-direct-labels
status: todo
requested: 2026-12-07
area: product
repo: evocaslab/ui
priority: 2
size: s
---

# Chart: direct labels at the end of a line

Left over from `B-261206-ui-chart-static-element` (and the chart core). Today the legend names the series; the dataviz
rule is to label the line itself at its right end where it fits.

## Done when

- `renderChart` (`src/chart/core.ts`) writes the series name at the last point of a line series when it fits inside the
  right margin without overlapping another label; otherwise the legend stays the only name. A fixture in
  `src/chart/fixtures/` covers both cases, and `just release-chart-build` is run (the static copy).
- `UiChart` and `<ui-chart>` show the same labels; axe stays clean in both themes.
