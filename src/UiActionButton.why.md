---
component: UiActionButton
status: stable
since: "0.74.0"
why: >-
  An action that takes time must not start twice on a double click, and must show that it works; every app was
  rebuilding that button.
requirements:
  - id: R1
    text: It is busy and ignores clicks while the promise of onClick is pending
    test: tests/actionButtons.test.ts
  - id: R2
    text: It follows the `busy` prop, names a key hint in aria-keyshortcuts and passes the accessibility check
    test: tests/actionButtons.test.ts
  - id: R3
    text: A busy button is never disabled, keeps the focus, ignores presses and says that it works
    test: tests/heardAndFocused.test.ts
  - id: R4
    text: Its text has a contrast of 4.5:1 at rest and under the pointer, in every theme preset and accent
    test: tests/buttonContrast.test.ts
a11y:
  pattern: A native button with aria-busy while working
  keyboard: Tab reaches it, Enter or Space acts
consumers: [demo/examples/ActionButtonsExample.vue]
static_twin: none
alternatives_rejected:
  - { option: a debounce on the click, reason: "it hides the busy state and still lets a slow action start twice" }
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/button/
---

Use it for a labelled action, with an icon when it helps. For a row action with no label use `UiIconButton`.
