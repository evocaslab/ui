---
component: UiChartFrame
status: stable
since: "0.65.0"
why: >-
  Charts from any library need the same frame: a title, fit-to-screen, reset zoom and a plot box whose size the chart
  can follow, so every app does not rebuild the toolbar and the sizing rules.
requirements:
  - id: R1
    text: Computes the plot height from the window, never under the minimum and never above the aspect cap.
    test: tests/chartFrame.test.ts
  - id: R2
    text: Has keyboard shortcuts for fit and reset that stay out of text fields.
    test: tests/chartFrame.test.ts
a11y:
  pattern: Labelled region with buttons
  keyboard: "f toggles fit, 0 resets zoom (only while zoomed), while focus is inside the frame"
consumers:
  - UiChart
  - demo/examples/ChartFrameExample.vue
static_twin: none
alternatives_rejected:
  - { option: a wrapper for one chart library, reason: apps use different libraries; the frame only hands out a size }
sources: []
---

Use it around any chart that should fill the available space. Do not use it for a small sparkline with no toolbar.
