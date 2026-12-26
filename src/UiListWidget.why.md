---
component: UiListWidget
status: stable
since: "0.56.0"
why: >-
  A number on a dashboard must never be read without the filters behind it, and it has to fail and load the way the list
  does.
requirements:
  - id: R1
    text: It names the active filters above its content
    test: tests/listViews.test.ts
  - id: R2
    text: In the error state it shows the list's alert instead of the content
    test: tests/listViews.test.ts
a11y:
  pattern: A section named by its title, with a heading
  keyboard: None of its own; Tab reaches the content and the retry button
consumers:
  - UiListDashboard
  - UiPageDashboard
static_twin: none
alternatives_rejected: []
sources: []
---

Use it for one titled figure or chart on a UiListDashboard. Do not use it for a number that does not come from the list's
query; UiStatCard is a plain figure.
