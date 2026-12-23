---
component: UiToastHost
status: stable
since: "0.56.0"
why: >-
  Confirmations of actions need one place that announces them, keeps errors until they are read and lets the person
  undo, instead of a message of its own on every page.
requirements:
  - id: R1
    text: Errors are in an alert region and the rest in a status region, and both exist before any toast
    test: tests/shell.test.ts
  - id: R2
    text: Errors stay until closed while other toasts leave by themselves
    test: tests/shell.test.ts
  - id: R3
    text: Each toast names its kind in words and has a close button labelled with its message
    test: tests/shell.test.ts
  - id: R4
    text: The pointer on a toast holds its auto-dismiss clock
    test: tests/shell.test.ts
  - id: R5
    text: An action button runs its action once and closes the toast
    test: tests/shell.test.ts
  - id: R6
    text: With reduced motion the toast does not animate
    test: tests/shell.test.ts
a11y:
  pattern: A labelled region holding a WAI-ARIA status and an alert
  keyboard: Tab reaches the action and close buttons, Enter or Space presses them
consumers:
  - UiToastHistory
static_twin: none
alternatives_rejected:
  - { option: letting error toasts expire, reason: "the person must be able to read them (WCAG 2.2.1 Timing Adjustable)" }
sources:
  - https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html
  - https://www.w3.org/WAI/WCAG22/Understanding/timing-adjustable.html
---

Use it once near the root of the app to confirm actions whose result is not visible, with an Undo where the action can
really be reverted. Do not use it for form field errors, long text or anything the person must act on or find again
later; a dialog, a banner or inline text fits those.
