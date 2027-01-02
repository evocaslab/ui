---
component: UiRowActions
status: stable
since: "0.56.0"
why: >-
  Actions on a row must fit both a phone and a wide screen from one list definition, keep labels matched to accessible
  names, and isolate destructive actions inside the menu.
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
  pattern: Inline buttons and links on wide screens, or a native details disclosure with them inside on narrow screens or with `menu`
  keyboard: Tab reaches each action or the trigger; Enter or Space opens the menu or runs an action; Escape closes the menu and returns focus to the summary
consumers:
  - UiContextActions
  - UiContextMenu
  - UiListView
static_twin: none
alternatives_rejected:
  - { option: separate mobile and desktop action lists per app, reason: "apps would drift on labels, destructive placement and new-tab warnings" }
  - { option: always use the tooltip as aria-label, reason: "fails WCAG 2.5.3 when the tooltip text does not contain the visible label" }
evidence:
  - "`src/UiRowActions.vue` uses `tooltip` as `aria-label` only when it contains `label` (WCAG 2.5.3), splits destructive actions after an `<hr>` in menu mode, and calls `event.preventDefault()` on Escape so an outer list keeps its selection"
  - "`tests/listHelpers.test.ts` proves inline naming, cross-origin `rel=\"noopener noreferrer\"` links, danger styling and mobile Escape focus restoration"
reopen_when: a consumer needs nested submenus, keyboard arrow navigation inside a `role="menu"` popup or a breakpoint other than 600 px
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/
---

Use it for the actions of one row, and ask for confirmation in the `run` of a destructive one. Do not use it for actions
on several selected rows; those belong in a selection bar such as `UiSelectionBar`.
