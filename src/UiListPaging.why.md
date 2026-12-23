---
component: UiListPaging
status: stable
since: "0.56.0"
why: >-
  The paging under a list has to stay in step with its query and remembered choices, as numbered pages or as a Load more
  button, without each page wiring that itself.
requirements:
  - id: R1
    text: A new rows-per-page choice is remembered for the list and goes back to page 1
    test: tests/listTable.test.ts
  - id: R2
    text: In load more mode the button grows the range, keeps focus, and the mode is remembered
    test: tests/listTable.test.ts
  - id: R3
    text: The rows shown line is a polite live region
    test: tests/listTable.test.ts
  - id: R4
    text: The mode toggle needs definition.loadMore, and the button goes when every row is shown
    test: tests/listTable.test.ts
a11y:
  pattern: A group of pressed buttons for the mode, then UiListPager or a Load more button with a live count
  keyboard: Tab moves between the controls; Enter or Space presses a button
consumers:
  - demo/examples/ListClientRowsExample.vue
  - demo/examples/ListTableExample.vue
static_twin: none
alternatives_rejected: []
sources:
  - https://www.w3.org/WAI/WCAG21/Understanding/status-messages.html
---

Use it under a `useList` list. Do not use it for rows without a `useList` list; UiListPager takes plain page and size
values.
