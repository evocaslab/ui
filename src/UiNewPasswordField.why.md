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
consumers: ["a consumer app"]
static_twin: none
alternatives_rejected: []
sources:
  - docs/changelog/2026-11-02-new-password.md
---

Use it where a person sets or changes a password: registration, reset, change. Match the rules to what the server
enforces, since the component only reports them.

For entering an existing password use UiPasswordField.
