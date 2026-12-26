---
component: UiChart
status: experimental
since: "0.66.0"
why: >-
  Apps need small bar, line, scatter and time-series charts that a keyboard and screen-reader user can read, without
  each of them pulling in a chart library and rebuilding the data table and the zoom controls.
requirements:
  - id: R1
    text: Draws the chart core's SVG together with a data table of the same data.
    test: tests/uiChart.test.ts
  - id: R2
    text: Arrow keys move over the points and a polite live region reads out where the focus is.
    test: tests/uiChart.test.ts
  - id: R3
    text: Legend buttons hide and show a series in both the drawing and the keyboard order.
    test: tests/uiChart.test.ts
  - id: R4
    text: A time axis zooms with + and -, and Reset zoom or the 0 key returns to the whole range.
    test: tests/uiChart.test.ts
a11y:
  pattern: Focusable plot with a live readout and a data table
  keyboard: >-
    Left and Right move along a series, Up and Down switch series, Home and End jump to the ends, Escape clears; on a
    time axis + and - zoom and Shift + arrows pan
consumers:
  - demo/examples/ChartExample.vue
static_twin: none
alternatives_rejected: []
sources: []
---

Use it for a small chart from rows of data. For dense data above the point budget, aggregate first or use a canvas
library. The design notes are in `docs/design/chart-core.md`.
