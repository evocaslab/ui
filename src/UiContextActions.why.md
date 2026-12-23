---
component: UiContextActions
status: stable
since: "0.65.0"
why: >-
  Rows, cards, map points and tags need extra actions without more buttons on screen. The wrapper adds right click,
  long press and the context-menu key, and keeps a visible "more" button because a hidden gesture is never the only
  path.
requirements:
  - id: R1
    text: Opens on right click, on a 500 ms touch long press that does not also click, and by context-menu key or Shift+F10.
    test: tests/contextActions.test.ts
  - id: R2
    text: A long press is cancelled by movement, an early release or a second finger.
    test: tests/contextActions.test.ts
  - id: R3
    text: A visible, named "more" button reaches the same menu.
    test: tests/contextActions.test.ts
  - id: R4
    text: A disabled wrapper leaves the browser menu alone and shows no "more" button.
    test: tests/contextActions.test.ts
a11y:
  pattern: WAI-ARIA menu opened from a wrapper, with a visible menu button
  keyboard: Context-menu key or Shift+F10 on the focused wrapper; Enter or Space on the "more" button
consumers:
  - UiContextMenu
  - demo/examples/ContextActionsExample.vue
static_twin: none
alternatives_rejected: []
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/
---

Use it to wrap one thing that has secondary actions. Do not use it where the actions are the main task; show them as
buttons or with UiRowActions.
