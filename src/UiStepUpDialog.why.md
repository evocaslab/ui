---
component: UiStepUpDialog
status: stable
since: "0.28.0"
why: >-
  A sensitive change needs a fresh proof of who is at the keyboard (password, authenticator code or passkey), and the
  dialog for that was taken from an app's local auth screens so apps do not each build it.
requirements:
  - id: R1
    text: Emits the password, or a six-digit code, or `passkey` for the chosen method; the code must be six digits to submit.
    test: tests/credentials.test.ts
  - id: R2
    text: Forgets the typed secret after a submit and when closed.
    test: tests/credentials.test.ts
  - id: R3
    text: When passkeys cannot work the method stays listed, disabled, with the reason.
    test: tests/credentials.test.ts
  - id: R4
    text: Shows the app's error and offers no method choice when there is only one method.
    test: tests/credentials.test.ts
a11y:
  pattern: WAI-ARIA APG modal dialog with a native radio group for the method
  keyboard: Enter or Ctrl+Enter submits, Esc closes unless busy
consumers: [a consumer app]
static_twin: none
alternatives_rejected:
  - { option: hiding the passkey method when it cannot work, reason: "the person should see the method and why it is unavailable" }
  - { option: the dialog verifying the proof itself, reason: "only the app and its server can; it closes the dialog or sets an error" }
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/
---

Use it before a change that a stolen session should not be able to make, such as removing a factor or changing the
email. Pass only the methods the person has, and verify the proof on the server.

Do not use it as a sign-in screen; use `UiAuthCard` there.
