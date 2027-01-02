---
component: UiDataTable
status: stable
since: "0.56.0"
why: >-
  A page with its own rows needs a real table with sortable headers, clickable rows and selection without adopting the
  whole `useList` engine.
requirements:
  - id: R1
    text: It is a real table whose sorted header carries aria-sort, with an empty text when there are no rows
    test: tests/listHelpers.test.ts
  - id: R2
    text: A sortable header is a button that emits sort and leaves the sorting to the page
    test: tests/listHelpers.test.ts
  - id: R3
    text: A clickable row opens on click, Enter and Space, and not from a button inside it
    test: tests/listHelpers.test.ts
  - id: R4
    text: Selectable rows have named checkboxes and a header checkbox, and the page owns the selected keys
    test: tests/listHelpers.test.ts
  - id: R5
    text: A table wider than the screen scrolls inside its wrapper
    test: tests/listHelpers.test.ts
a11y:
  pattern: Native table with a caption, scope="col" column headers and aria-sort on sortable ones
  keyboard: Tab reaches the sort buttons, checkboxes and clickable rows; Enter or Space on a focused row opens it
consumers:
  - demo/examples/ListHelpersExample.vue
static_twin: none
alternatives_rejected:
  - { option: CSS grid or flex rows styled like a table, reason: "loses native table semantics, column-header announcements and `aria-sort`" }
  - { option: require UiListView and useList for every table, reason: "too heavy for static or in-memory tables that do not need URL state, filters or saved views" }
evidence:
  - "`src/UiDataTable.vue` uses a native `<table>` with `caption`, `scope=\"col\"`, `aria-sort`, and ignores row clicks originating from interactive descendants"
  - "`tests/listHelpers.test.ts` proves selection checkboxes with indeterminate header state, sorting emit, keyboard row open and 375 px overflow scrolling"
reopen_when: a consumer needs virtualized scrolling for thousands of client-side rows, inline cell editing or multi-column header spans
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/table/
  - https://www.w3.org/WAI/ARIA/apg/patterns/table/examples/sortable-table/
---

Use it for rows the page already holds and sorts itself. Do not use it for a list with search, filters, saved views or
paging kept in the URL; that is `useList` with `UiListView`.
