---
component: UiDashboard
status: experimental
since: "0.92.0"
why: >-
  A dashboard people can arrange has to be drawn from data, not from markup, and must fill a wide screen without holes
  whatever order and sizes they choose. Apps would otherwise write that grid each time.
requirements:
  - id: R1
    text: Packs the widgets into rows that fill the grid at every width, in markup order, keeping figures and blocks apart.
    test: tests/dashboard.test.ts
  - id: R2
    text: Draws a saved layout of ids and sizes, and leaves out an unknown widget with a note.
    test: tests/dashboard.test.ts
  - id: R3
    text: Has no accessibility violations.
    test: tests/dashboard.test.ts
a11y:
  pattern: A labelled list of widgets; the note is a status region
  keyboard: The widgets' own controls in the order shown
consumers:
  - demo/examples/DashboardExample.vue
static_twin: none
alternatives_rejected:
  - { option: "CSS grid with grid-auto-flow: dense", reason: "it shows widgets out of their Tab order" }
  - { option: free placement with x and y, reason: "it leaves holes and needs a drag to be usable" }
sources: []
---

Use it inside `UiPageDashboard` when the set of widgets is data. For a fixed handful of cards, put them in
`UiPageDashboard` directly.
