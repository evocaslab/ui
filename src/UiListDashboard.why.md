---
component: UiListDashboard
status: deprecated
replacement: UiDashboard
since: "0.56.0"
why: >-
  Numbers drawn from one list belong together in one labelled, responsive grid, where the same query and filters apply
  to every widget.
requirements:
  - id: R1
    text: It shows its UiListWidget children together, each with its filter note or state, and passes axe
    test: tests/listViews.test.ts
a11y:
  pattern: A section named by the label prop
  keyboard: None of its own; Tab follows the widgets' content
consumers:
  - demo/examples/ListDashboardExample.vue
static_twin: none
alternatives_rejected: []
sources: []
---

Deprecated: lay out widgets with UiDashboard, which also keeps their order, size and period. This grid stays as it is
until the next major version.
