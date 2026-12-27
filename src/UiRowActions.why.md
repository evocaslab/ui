---
component: UiRowActions
status: stable
since: "0.56.0"
why: >-
  Actions on a row have to fit a phone and a wide screen from one list, named after their target, with the dangerous ones
  set apart.
requirements:
  - id: R1
    text: Inline buttons are named by the tooltip and busy disables them
    test: tests/listHelpers.test.ts
  - id: R2
    text: A link to another origin opens in a new tab and says so, and an in-app link stays in this tab
    test: tests/listHelpers.test.ts
  - id: R3
    text: On a phone it is a menu that closes after a pick, and Escape returns focus to the trigger
    test: tests/listHelpers.test.ts
  - id: R4
    text: In the menu a destructive action comes last, after a separator, in the danger colour
    test: tests/listTable.test.ts
a11y:
  pattern: Inline buttons and links, or a native details disclosure with them inside
  keyboard: Tab reaches each action or the trigger; Enter or Space opens the menu or runs an action; Escape closes the menu
consumers:
  - UiContextActions
  - UiContextMenu
  - UiListView
static_twin: none
alternatives_rejected: []
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/
---

Use it for the actions of one row, and ask for confirmation in the `run` of a destructive one. Do not use it for actions
on several selected rows; those belong in a selection bar such as UiSelectionBar.
