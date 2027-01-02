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
  - id: R4
    text: With useDashboard a person edits, saves, reopens and resets without dragging, and unknown saved data is kept.
    test: tests/dashboardEdit.test.ts
  - id: R5
    text: Saved dashboards use the saved views' store and menu, and an unknown saved widget does not break the page.
    test: tests/dashboardEdit.test.ts
  - id: R6
    text: With definition.controls one period and comparison drives all widgets, is in the address and is saved.
    test: tests/dashboardPeriod.test.ts
  - id: R7
    text: A saved view is a tile (total or top rows) added from the views menu; a removed view leaves a note.
    test: tests/dashboardViews.test.ts
a11y:
  pattern: A labelled list of widgets; notes are status regions; while editing, buttons and radio groups, widget bodies inert
  keyboard: Tab through the buttons and the widgets' controls in the order shown; arrows in a size radio group
consumers:
  - demo/examples/DashboardExample.vue
  - demo/examples/DashboardEditExample.vue
  - demo/examples/DashboardViewsExample.vue
static_twin: none
alternatives_rejected:
  - { option: "CSS grid with grid-auto-flow: dense", reason: "it shows widgets out of their Tab order" }
  - { option: free placement with x and y, reason: "it leaves holes and needs a drag to be usable" }
sources: []
---

Use it inside `UiPageDashboard` when the set of widgets is data. For a fixed handful of cards, put them in
`UiPageDashboard` directly.
