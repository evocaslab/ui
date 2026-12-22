---
component: UiTotpReplaceDialog
status: stable
since: "0.73.0"
why: >-
  Switching authenticator apps used to require removing the existing one first, which is blocked when it is the only
  second factor and otherwise leaves a gap without 2FA; this dialog collects a code from the new authenticator while
  making clear the old one stays active until confirmed.
requirements:
  - id: R1
    text: Shows the new QR image with alt text, the secret with a copy button, and tells the person their current authenticator keeps working until confirmed.
    test: tests/totpReplaceDialog.test.ts
  - id: R2
    text: Emits `submit` only with a six-digit code (`v-model:code`), and blocks submission while `busy` or invalid.
    test: tests/totpReplaceDialog.test.ts
  - id: R3
    text: Cancel, Esc and close each emit `cancel` once so the app can drop the parked secret, and clear `code` on close.
    test: tests/totpReplaceDialog.test.ts
  - id: R4
    text: Shows `error` in the dialog alert and supports shell text translation.
    test: tests/totpReplaceDialog.test.ts
a11y:
  pattern: WAI-ARIA APG modal dialog wrapping `UiTotpSetup` in `bare` mode
  keyboard: Enter or Ctrl+Enter submits a six-digit code, Esc closes and emits `cancel` unless `busy`
consumers: [demo/examples/TotpReplaceExample.vue]
static_twin: none
alternatives_rejected:
  - { option: calling the replace API inside the dialog, reason: "only the app owns its API routes, step-up tokens and error messages" }
  - { option: reusing UiTotpSetup directly without a wrapper dialog, reason: "replacing an active authenticator needs the reassuring intro and Cancel/Esc/close `cancel` event to drop the parked secret" }
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/
---

Use it when a signed-in user already has an authenticator app and wants to switch to a new one in one atomic step.
The app starts the replacement on the server to obtain `qrSvg` and `secret`, opens the dialog, confirms on `submit`,
and drops the parked secret on `cancel`.

Do not use it for first-time authenticator enrolment (`UiTotpSetup` or `UiTotpEnrol`) or for step-up verification
(`UiStepUpDialog`).
