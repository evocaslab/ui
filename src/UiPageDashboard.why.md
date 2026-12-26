---
component: UiPageDashboard
status: stable
since: "0.56.0"
why: >-
  A dashboard needs a responsive grid of widgets under the same header and states as the other pages, one column on a
  phone and as many as fit above it.
requirements:
  - id: R1
    text: Puts the widgets of the default slot in the grid.
    test: tests/pages.test.ts
  - id: R2
    text: Shows the widgets only when ready, with loading, empty and error states otherwise.
    test: tests/pages.test.ts
  - id: R3
    text: Forwards the header slots and the navigate event.
    test: tests/pages.test.ts
  - id: R4
    text: The hero shape makes the header a home page's first screen, with the highlight slot beside it when ready.
    test: tests/pages.test.ts
a11y:
  pattern: Page heading with status and alert regions for the states
  keyboard: Native controls in reading order
consumers:
  - demo/examples/PageHomeExample.vue
  - demo/examples/PageTemplatesExample.vue
static_twin: src/static/pages.css
alternatives_rejected:
  - { option: a widget framework that loads data, reason: "templates are layout and states only; any card fits the grid" }
sources: []
---

Use it for an overview of cards such as `UiStatCard` or `UiListWidget`. Do not use it for a single list or record.
