---
component: UiToastHistory
status: stable
since: "0.64.0"
why: >-
  A toast leaves by itself, so a person who missed one needs a place to read it again.
requirements:
  - id: R1
    text: The button opens a panel with the records newest first, each with its kind in words, message, time and repeats
    test: tests/toastHistory.test.ts
  - id: R2
    text: The button's aria-expanded flips and its aria-controls names the open panel
    test: tests/toastHistory.test.ts
  - id: R3
    text: Clear empties the history, shows the empty text and disables itself
    test: tests/toastHistory.test.ts
  - id: R4
    text: Escape closes an open panel and returns focus to the button; a closed one lets Escape through
    test: tests/toastHistory.test.ts
  - id: R5
    text: Without the toasts prop it reads the shared queue
    test: tests/toastHistory.test.ts
  - id: R6
    text: With icon the button is a bell without text that keeps its accessible name and tooltip
    test: tests/toastHistory.test.ts
a11y:
  pattern: WAI-ARIA disclosure that opens a labelled group
  keyboard: Enter or Space on the button opens or closes, Tab reaches Clear, Escape closes and focuses the button
consumers:
  - demo/examples/ToastsExample.vue
static_twin: none
alternatives_rejected: []
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/
---

Use it in a toolbar or app bar next to the UiToastHost that shows the live toasts, with the same queue. Do not use it as
a lasting log of what the app did (UiActivityLog) or for messages the person must act on.
