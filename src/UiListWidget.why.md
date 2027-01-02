---
component: UiListWidget
status: stable
since: "0.56.0"
why: >-
  A number on a dashboard must never be read without the filters behind it, and it has to fail and load the way the list
  does. Short lists on a dashboard were drawn by hand beside the full list, so their filter, count and link could differ
  from the page; here one definition gives all of them.
requirements:
  - id: R1
    text: It names the active filters above its content
    test: tests/listViews.test.ts
  - id: R2
    text: In the error state it shows the list's alert instead of the content
    test: tests/listViews.test.ts
  - id: R3
    text: With a list it shows the top rows and the total, and its link opens the page with the same filter, sort and total
    test: tests/listWidget.test.ts
  - id: R4
    text: It never reads or writes the address
    test: tests/listWidget.test.ts
  - id: R5
    text: Loading keeps the place of the rows, empty is one sentence, and an error stays in the widget with Retry
    test: tests/listWidget.test.ts
  - id: R6
    text: After a failed refresh the old rows stay with their time, but never the rows of another filter
    test: tests/listWidget.test.ts
  - id: R7
    text: It loads neither UiListView nor useList
    test: tests/entryPoints.test.ts
  - id: R8
    text: It fits a phone and a wide screen in both themes, and its height does not change when the rows arrive
    test: e2e/list-widget.spec.ts
a11y:
  pattern: A section named by its title, with a heading; the link to the page carries the title too
  keyboard: Tab reaches each row with an address, the link to the page and the retry button
consumers:
  - UiListDashboard
  - UiPageDashboard
static_twin: none
alternatives_rejected:
  - { option: a small mode of UiListView, reason: "a dashboard would load the toolbar, paging, selection and export code for five rows" }
  - { option: a timer in each widget, reason: "updates need one control to pause them, so the dashboard refreshes all widgets" }
  - { option: keeping old rows when the filter changes, reason: "they would stand under the name of a filter they do not match" }
sources:
  - https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html
---

Use it for one titled figure or chart, or the top rows of a list, on a UiListDashboard. Do not use it for a number that
does not come from the list's query. For the count alone, without a box or rows, give the same list to UiStatCard. It has
no toolbar, paging, selection, export or inline edit: those are on the full page, one link away.
