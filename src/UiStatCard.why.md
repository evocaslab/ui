---
component: UiStatCard
status: stable
since: "0.56.0"
why: >-
  A dashboard figure has to be read as label, value and note together, show loading, errors and "needs attention" in more
  than colour, and sometimes open or filter what it counts.
requirements:
  - id: R1
    text: Without a link or action it is a group named by its label, showing the value and note.
    test: tests/dashboardParts.test.ts
  - id: R2
    text: Attention is also stated in text, loading sets aria-busy and an error is an alert.
    test: tests/dashboardParts.test.ts
  - id: R3
    text: With href the whole card is a link named by label, value and note, without the actions slot.
    test: tests/dashboardParts.test.ts
  - id: R4
    text: With pressed it is a button with aria-pressed; with only a click listener it is a plain button.
    test: tests/dashboardParts.test.ts
  - id: R5
    text: An interactive card is at least 44 px, has a focus ring and a pressed style that is not only a colour.
    test: tests/dashboardParts.test.ts
  - id: R6
    text: The header variant puts the icon and label above the value and stays visible in forced colours.
    test: tests/dashboardParts.test.ts
a11y:
  pattern: Labelled group, link or toggle button, chosen by the props
  keyboard: An interactive card takes focus; Enter follows a link, Enter or Space presses a button
consumers:
  - demo/examples/DashboardPartsExample.vue
static_twin: none
alternatives_rejected:
  - { option: a `to` prop for router links, reason: "pass the resolved URL as href and handle the click, so no router is needed" }
sources: []
---

Use it for one figure on a dashboard. Put actions beside an interactive card, not inside it: a control inside a link or
button is invalid. Do not use it for a row of filter chips (`UiSummaryChips`).
