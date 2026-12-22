---
component: UiErrorSnack
status: stable
since: "0.56.0"
why: >-
  An error message must not vanish before a screen reader or a slow reader gets to it, so one message stays at the
  bottom of the screen until the person closes it.
requirements:
  - id: R1
    text: It is an alert with the message that stays past any timeout
    test: tests/errorSnack.test.ts
  - id: R2
    text: An empty message shows nothing, and Close sets the model back to an empty string
    test: tests/errorSnack.test.ts
  - id: R3
    text: The alert region stays in the page while empty, and the message appears inside it
    test: tests/errorSnack.test.ts
  - id: R4
    text: The Close button is at least 44 px
    test: tests/errorSnack.test.ts
  - id: R5
    text: With reportable, a Report button emits report with the message
    test: tests/problemReport.test.ts
a11y:
  pattern: WAI-ARIA alert
  keyboard: Tab reaches Report (when shown) and Close, Enter or Space presses them
consumers:
  - demo/examples/ErrorSnackExample.vue
static_twin: none
alternatives_rejected:
  - { option: a timed message, reason: "it can vanish before a screen reader or a slow reader gets to it" }
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/alert/
  - https://www.w3.org/WAI/WCAG22/Understanding/timing-adjustable.html
---

Use it for one error that has no better place on the page, such as a request that failed. Do not use it for messages
that may expire or for several at once (UiToastHost), or for the error of a form field.
