---
component: UiNewPasswordField
status: stable
since: "0.17.0"
why: >-
  Consumer apps had copies of the same new-password form, so the rules checklist, the repeat field and the validity
  signal were moved into one component.
requirements:
  - id: R1
    text: "Rules are listed as met or not met in text and linked to the input, and `valid` is emitted each time validity changes."
    test: tests/newPassword.test.ts
  - id: R2
    text: "The repeat field can be turned off, leaving one input."
    test: tests/newPassword.test.ts
  - id: R3
    text: "A strength meter with its level in text appears only when asked for."
    test: tests/newPassword.test.ts
  - id: R4
    text: "A generated password fills the fields, is announced without the password being read out and can be copied."
    test: tests/generatePassword.test.ts
  - id: R5
    text: "A given username is put in a hidden input for password managers."
    test: tests/newPassword.test.ts
a11y:
  pattern: "password inputs described by a checklist"
  keyboard: "native input keys; the buttons are in the Tab order"
consumers:
  - UiChangePasswordForm
static_twin: none
alternatives_rejected: []
sources:
  - docs/changelog/2026-11-archive.md
---

Use it where a person sets or changes a password: registration, reset, change. Match the rules to what the server
enforces, since the component only reports them.

For entering an existing password use UiPasswordField.

The repeat field is on by default (`confirm` defaults to true). HQ's form-fields practice says no confirm-password
field where a reveal button exists, and the inner UiPasswordField has one, so the better default is `confirm: false`.
It is kept for now only because flipping it changes `valid` for every existing consumer that does not pass `confirm`;
that is a breaking change (a major version in 0.x terms: a minor with a CHANGELOG "Changed" line) the maintainer
decides. New code should pass `confirm: false`.
