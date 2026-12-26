---
component: UiPasswordField
status: stable
since: "0.15.0"
why: >-
  Password entry has rules that are easy to get wrong in each app: a reveal control that is a real button, a value
  hidden again on submit, paste never blocked and the right autocomplete for password managers.
requirements:
  - id: R1
    text: "It starts masked, with a lock icon, a real reveal button and autocomplete current-password."
    test: tests/formFields.test.ts
  - id: R2
    text: "The button toggles the value and is renamed to the action it will do."
    test: tests/formFields.test.ts
  - id: R3
    text: "The value is hidden again on Enter and on form submit."
    test: tests/formFields.test.ts
  - id: R4
    text: "autocomplete can be new-password, paste is never blocked and the texts are translatable."
    test: tests/formFields.test.ts
  - id: R5
    text: "It passes axe both shown and masked."
    test: tests/formFields.test.ts
a11y:
  pattern: "password input with a labelled reveal button"
  keyboard: "Tab to the reveal button, Enter or Space toggles"
consumers:
  - UiChangePasswordForm
  - UiNewPasswordField
  - UiStepUpDialog
static_twin: none
alternatives_rejected:
  - { option: "blocking paste", reason: "it breaks password managers" }
sources:
  - the org's form-fields practice
---

Use it for entering a password or another secret such as a key. Where a person creates a new password with rules to
meet, use UiNewPasswordField.
