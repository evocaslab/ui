---
component: UiSettingsCard
status: stable
since: "0.65.0"
why: >-
  A settings page needs one saving rule: most values save on change with a visible result, and a secret needs one explicit
  Save that the browser cannot fill and a stray click cannot trigger.
requirements:
  - id: R1
    text: In auto mode there is no Save button; a saved card says "Saved" and an undoable one offers Undo, which emits undo.
    test: tests/settingsCard.test.ts
  - id: R2
    text: In explicit mode it is a form with autocomplete off and one Save button that emits save, disabled while saving.
    test: tests/settingsCard.test.ts
  - id: R3
    text: An error status shows the error text as an alert.
    test: tests/settingsCard.test.ts
a11y:
  pattern: Group or form labelled by its heading, with a status region and an alert for errors
  keyboard: Tab through the fields; Enter in an explicit card submits
consumers:
  - UiChangePasswordForm
  - UiPageSettings
  - UiSecurityPanel
static_twin: none
alternatives_rejected:
  - { option: a card with both autosave and a Save button, reason: "the user could not tell whether a change was already kept" }
sources: []
---

Use it for one setting or a small related group on a `UiPageSettings` section. Use `mode="explicit"` only for a secret
such as a password or an email change; everything else saves on change and the app sets `status`.
