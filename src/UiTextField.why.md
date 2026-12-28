---
component: UiTextField
status: stable
since: "0.15.0"
why: >-
  One shared field keeps the form rules in one place: an always visible label, an icon that names the kind of content
  together with the matching type, inputmode and autocomplete, and hints and errors that are read with the input.
requirements:
  - id: R1
    text: "The label is linked to the input, and each kind sets its icon, type, inputmode and autocomplete."
    test: tests/formFields.test.ts
  - id: R2
    text: "Attributes passed by the caller win over the kind, and plain text has no icon."
    test: tests/formFields.test.ts
  - id: R3
    text: "The hint and every error are linked to the input."
    test: tests/formFields.test.ts
  - id: R4
    text: "Multiline mode is a labelled textarea."
    test: tests/formFields.test.ts
  - id: R5
    text: "The help button sits in the box and stays out of the input's accessible name."
    test: tests/helpHint.test.ts
  - id: R6
    text: "The box is 44 px high and its look is set with CSS variables."
    test: tests/formFields.test.ts
  - id: R7
    text: "A required field is marked beside its label and for screen readers, and passing through a field shows no error."
    test: tests/requiredFields.test.ts
a11y:
  pattern: "native input or textarea with a label and aria-describedby"
  keyboard: "native text input keys"
consumers:
  - UiColorField
  - UiCredentialList
  - UiDateField
  - UiDateTimeField
  - UiMultiSelectField
  - UiNumberField
  - UiPasskeyEnrolButton
  - UiPasswordField
  - UiQuantityField
  - UiSelectField
  - UiStepUpDialog
  - UiTimeField
  - UiTotpSetup
static_twin: none
alternatives_rejected:
  - { option: "a leading icon in place of the label", reason: "an icon never replaces a visible label" }
sources:
  - the org's form-fields practice
---

Use it for every free text entry: name, e-mail, code, search, address, telephone. Choose the `kind` rather than setting
type and autocomplete by hand.

For passwords use UiPasswordField or UiNewPasswordField, and for amounts UiQuantityField.
