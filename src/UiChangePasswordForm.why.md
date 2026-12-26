---
component: UiChangePasswordForm
status: experimental
since: "0.69.0"
why: >-
  There was a new-password field but no form for the current plus the new password with the result of the call, so each
  app wrote its own.
requirements:
  - id: R1
    text: "One form takes the current password, the new one and its repeat and calls the app's function."
    test: tests/changePasswordForm.test.ts
  - id: R2
    text: "The result is shown: Saved with the fields cleared, or the app's message with the fields kept."
    test: tests/changePasswordForm.test.ts
  - id: R3
    text: "A missing current password or a new one that breaks the rules is named and the app is not called."
    test: tests/changePasswordForm.test.ts
a11y:
  pattern: "one form with labelled password inputs, a status region and an alert"
  keyboard: "native input keys; Enter submits; the buttons are in the Tab order"
consumers:
  - demo/examples/ChangePasswordExample.vue
static_twin: none
alternatives_rejected:
  - option: "emit a save event and let the app pass status and error"
    reason: "every app would repeat the same busy, cleared-fields and message wiring"
sources:
  - docs/changelog/README.md
---

Use it on an account or security page where a signed-in person changes their password.

For a reset by e-mail link, where there is no current password, use UiNewPasswordField.
