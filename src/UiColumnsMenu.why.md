---
component: UiColumnsMenu
status: stable
since: "0.56.0"
why: >-
  A table that the page manages itself still needs a way to choose which columns show and in what order, without a drag
  gesture.
requirements:
  - id: R1
    text: A checkbox per column shows or hides it, a locked column stays on, and a reset button emits reset
    test: tests/listHelpers.test.ts
  - id: R2
    text: Up and down buttons move a shown column, v-model holds the keys in display order and focus follows the column
    test: tests/listHelpers.test.ts
  - id: R3
    text: Showing or hiding a column keeps the order the person chose, with a hidden one listed after its neighbour
    test: tests/listHelpers.test.ts
a11y:
  pattern: Native details disclosure holding checkboxes and named move buttons
  keyboard: Enter or Space opens or closes it; Tab moves through the checkboxes and buttons; Escape is not handled by the menu
consumers:
  - UiListToolbar
static_twin: none
alternatives_rejected: []
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/
---

Use it for a table the page manages itself, and render the columns in the order `v-model` gives. Do not use it for a list
built on `useList`, because UiListToolbar already has a column chooser.
