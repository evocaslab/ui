---
component: UiAuthCard
status: stable
since: "0.22.0"
why: >-
  Sign-in, invitation and reset pages need the same card (heading, inline error, fields, one primary action, keyboard
  submit and focus), and apps kept their own copies of it.
requirements:
  - id: R1
    text: Is a group named by its `h1`, shows an error as an alert, renders the brand and actions slots and prints the submit hint.
    test: tests/formDialogs.test.ts
  - id: R2
    text: Focuses the first field, submits on Ctrl+Enter, and drops a submit that is busy or not valid.
    test: tests/formDialogs.test.ts
  - id: R3
    text: A submit with field errors focuses the first field in error and emits nothing.
    test: tests/formDialogs.test.ts
  - id: R4
    text: A password manager's fill and submit, native `form.submit()` included, signs in or does nothing, and never reloads the page or puts a value in the address.
    test: tests/autoSubmit.test.ts
a11y:
  pattern: Form in a group named by a level 1 heading, with an alert for the error
  keyboard: Enter in a field or Ctrl/Cmd+Enter submits; Tab moves over fields and actions
consumers:
  - UiPasskeyReason
  - UiTotpSetup
static_twin: none
alternatives_rejected: []
sources: []
---

Use it for a public page with one job and one primary action: sign-in, accepting an invitation, resetting a password.
Give each step of a multi-step flow its own `key` so the first field gets the focus again.

Do not use it for a form inside the signed-in app; use a page form or `UiFormDialog` there. The page title and the
surrounding `v-main` stay with the app.
