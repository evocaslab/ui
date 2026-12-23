---
component: UiListDashboard
status: stable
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

Use it to lay out UiListWidgets that read the same list query. Do not use it as a general page layout for unrelated
cards; UiPageDashboard is the page template.
