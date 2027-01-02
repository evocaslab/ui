---
component: UiSparkline
status: experimental
since: "0.92.0"
why: >-
  A figure often needs its recent course beside it, and a hand-made line hides missing days by bridging them and gives a
  screen reader nothing.
requirements:
  - id: R1
    text: A null value breaks the line and reads "no data" in the table, never 0.
    test: tests/sparkline.test.ts
  - id: R2
    text: The picture is hidden from assistive technology and the points are a table named by the label.
    test: tests/sparkline.test.ts
  - id: R3
    text: Has no accessibility violations.
    test: tests/sparkline.test.ts
a11y:
  pattern: A decorative SVG with a visually hidden data table
  keyboard: Takes no focus
consumers:
  - demo/examples/DashboardPartsExample.vue
static_twin: none
alternatives_rejected:
  - { option: a UiChart in the card, reason: "its axes, legend, tooltip and buttons do not fit a figure" }
  - { option: a trend prop on UiStatCard, reason: "a table inside a link or button card is invalid; the caption slot already fits" }
sources: []
---

Use it under one figure on a dashboard. To read values by pointing or to compare series use `UiChart`.
