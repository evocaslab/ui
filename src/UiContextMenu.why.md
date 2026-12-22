---
component: UiContextMenu
status: stable
since: "0.65.0"
why: >-
  A menu opened at a point needs its own focus, key and dismissal handling. It is a separate part so that any trigger,
  not only the UiContextActions wrapper, can open the same accessible menu.
requirements:
  - id: R1
    text: Is a named role=menu that focuses its first enabled item and has no axe violations.
    test: tests/contextActions.test.ts
  - id: R2
    text: Arrow keys move and wrap, skipping disabled items; Home and End jump to the ends.
    test: tests/contextActions.test.ts
  - id: R3
    text: Escape closes it and returns focus; Tab and a press outside close it.
    test: tests/contextActions.test.ts
  - id: R4
    text: Destructive items come last after a separator, a disabled item never runs, and items are at least 44 px high.
    test: tests/contextActions.test.ts
a11y:
  pattern: WAI-ARIA menu
  keyboard: Arrow keys, Home, End, Enter or Space, Escape, Tab
consumers:
  - UiContextActions
static_twin: none
alternatives_rejected: []
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/menubar/
---

Use it when you place the trigger yourself, for example on a map point. For an element on the page use
UiContextActions, which brings the triggers and the "more" button. Do not use it for site navigation.
