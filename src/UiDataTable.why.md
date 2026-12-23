---
component: UiDataTable
status: stable
since: "0.56.0"
why: >-
  A page with its own rows needs a real table with sortable headers, clickable rows and selection, without adopting the
  whole list engine.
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
  pattern: Native table with a caption, column headers and aria-sort on sortable ones
  keyboard: Tab reaches the sort buttons, checkboxes and clickable rows; Enter or Space on a focused row opens it
consumers:
  - demo/examples/ListHelpersExample.vue
static_twin: none
alternatives_rejected: []
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/table/
  - https://www.w3.org/WAI/ARIA/apg/patterns/table/examples/sortable-table/
---

Use it for rows the page already holds and sorts itself. Do not use it for a list with search, filters, saved views or
paging kept in the URL; that is `useList` with UiListView.
