---
component: UiRecoveryCodesStep
status: experimental
since: "0.67.0"
why: >-
  Recovery codes are shown once, so the step needs a heading that takes focus, the reason and an explicit confirmation
  before the page moves on.
requirements:
  - id: R1
    text: Focuses its heading at the level the page asks for.
    test: tests/signInFlow.test.ts
  - id: R2
    text: Reports done only from its button.
    test: tests/signInFlow.test.ts
a11y:
  pattern: Card with a focused heading, the code list and one confirming button
  keyboard: Focus starts on the heading; Tab reaches copy, download and the button
consumers: [a consumer app]
static_twin: none
alternatives_rejected:
  - { option: a dialog, reason: "a stray Esc would lose codes that cannot be shown again" }
sources: []
---

Use it right after the first second factor is added or the codes are renewed.
