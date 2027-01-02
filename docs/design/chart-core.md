# Chart core

`src/chart/core.ts` draws small charts (bar, grouped bar, stacked bar, stacked area, line, scatter, time series) as a pure function: a spec
(JSON Schema: `src/chart/chartSpec.schema.json`) and rows in, an SVG string and a data table out. No DOM, no
dependencies, label widths from a fixed 7 px per character, colours from the `--ui-chart-1` ... `--ui-chart-8` tokens
(each with a fallback), text and axes in `currentColor`. `UiChart` (Vue) redraws with it on size, legend and zoom
changes; the fixtures in `src/chart/fixtures/` (`*.json` input, expected `*.svg` and `*.table.html`) are the contract
another renderer is tested against byte for byte (`tests/chartCore.test.ts`; regenerate after a deliberate change with
`UPDATE_CHART_FIXTURES=1 npx vitest run tests/chartCore.test.ts`, then read the diff).

Dense data does not belong here: ECharts or uPlot. The core warns above `POINT_BUDGET`.

## Point budget

Measured by `e2e/chart-redraw.perf.ts` (`npx playwright test -c playwright.perf.config.ts e2e/chart-redraw.perf.ts`):
a 3-series line chart redrawn in Chromium, median of 15 runs of "build the SVG string, replace the markup, force
layout" (paint is the browser's, after it). Dev machine at load average 33, 2026-12-06, so the numbers are slow ones.

| Marks | Median | Max |
| --- | --- | --- |
| 250 | 1.9 ms | 2.7 ms |
| 500 | 2.7 ms | 2.8 ms |
| 1000 | 5.1 ms | 7.4 ms |
| 2000 | 9.7 ms | 11.7 ms |
| 4000 | 18.1 ms | 22.1 ms |
| 8000 | 38.4 ms | 53.1 ms |
| 16000 | 74.7 ms | 101.1 ms |

The cost is linear, about 5 us a mark. The rule: the largest size tried that stays under half a 60 fps frame (8 ms),
so a device 2-3x slower still holds a frame: **1000** (a one-source guess of 1000 from a skill's chart table is
confirmed by the measurement, not copied from it). Rerun the measure after a change to the drawing code.

## Not done yet

- Direct labels at the end of a line where they fit (the legend is the only series name).
- A Rust copy of the core for folio, and the static `ui-chart` element: `B-261206-ui-chart-static-element`.
