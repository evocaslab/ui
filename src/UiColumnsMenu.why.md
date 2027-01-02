---
component: UiColumnsMenu
status: stable
since: "0.56.0"
why: >-
  A page-managed table still needs column visibility and order controls without forcing drag gestures or adopting
  `useList`.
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
  - id: R4
    text: Escape closes an open menu and returns focus to its summary button before outer menus handle Escape
    test: tests/listHelpers.test.ts
a11y:
  pattern: Native details disclosure holding checkboxes and named move buttons
  keyboard: Enter or Space opens or closes the summary; Tab moves through checkboxes and buttons; Escape closes the panel and returns focus to the summary
consumers:
  - UiListToolbar
static_twin: none
alternatives_rejected:
  - { option: drag and drop column headers only, reason: "requires a pointer and has no simple keyboard path inside a compact menu" }
  - { option: require useList for every table, reason: "pages with their own in-memory rows should not adopt the URL/filter engine just to hide or reorder columns" }
evidence:
  - "`src/UiColumnsMenu.vue` binds `@keydown.esc=\"closeOnEscape\"` from `src/lists/panelAlign.ts`, calling `preventDefault()` so an enclosing menu keeps its own Escape"
  - "`tests/listHelpers.test.ts` proves checkboxes, locked columns, move buttons, focus retention, hidden-neighbour ordering and Escape closing"
reopen_when: a consumer needs nested menus, drag-to-reorder headers or keyboard shortcuts inside a `role="menu"` widget instead of a native `<details>` disclosure
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/
---

Use it for a table the page manages itself, and render the columns in the order `v-model` gives. Do not use it for a list
built on `useList`, because `UiListToolbar` already has a column chooser.
