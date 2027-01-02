---
component: UiActionButton
status: stable
since: "0.74.0"
why: >-
  An async action must not start twice on a double click and must keep keyboard focus while working, rather than
  disabling itself and dropping focus in every app.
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
  pattern: Native button with aria-busy and aria-disabled (never disabled) while working, plus optional aria-keyshortcuts
  keyboard: Tab reaches it, Enter or Space acts; focus stays on it while busy and returns only if not moved elsewhere
consumers: [demo/examples/ActionButtonsExample.vue]
static_twin: none
alternatives_rejected:
  - { option: a debounce on the click, reason: "it hides the busy state and still lets a slow action start twice" }
  - { option: native disabled attribute while pending, reason: "browsers drop focus from a disabled button and fade its label below readable contrast" }
evidence:
  - "`src/UiActionButton.vue` sets `:disabled=\"disabled && !working\"`, `:aria-disabled=\"working || undefined\"` and intercepts clicks in the capture phase with `holdPress`"
  - "`src/actions.css` fades only non-busy disabled buttons so working labels stay readable"
  - "`tests/actionButtons.test.ts` proves single-flight pending promises, focus restoration, non-scrolling return and label wrapping"
reopen_when: a consumer needs built-in progress percentage or cancel-in-flight semantics on the button itself
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/button/
---

Use it for a labelled action, with an icon when it helps. For a row action with no label use `UiIconButton`.
