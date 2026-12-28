---
component: UiPageForm
status: stable
since: "0.56.0"
why: >-
  A form page needs Save and Cancel that stay in view, locked fields while saving, a failed save that says so, a question
  before unsaved edits are lost and focus on the field to fix, on top of the header and states every page shares.
requirements:
  - id: R1
    text: A form submit emits submit, and the actions-bar slot renders in the action bar.
    test: tests/pages.test.ts
  - id: R2
    text: While busy the form is aria-busy, its fields are disabled and the action bar is told.
    test: tests/pages.test.ts
  - id: R3
    text: Shows content only when ready, with loading, empty and error states otherwise.
    test: tests/pages.test.ts
  - id: R4
    text: The gone status shows a not-found state instead of the form.
    test: tests/pages.test.ts
  - id: R5
    text: Save and Cancel show by default, each replaceable by a slot, and a failed save is an alert.
    test: tests/pageForm.test.ts
  - id: R6
    text: A failed rule holds back the submit and focuses the first invalid field, also inside a Vuetify app.
    test: tests/pageForm.test.ts
  - id: R7
    text: With model, unsaved edits guard Cancel, a tab close and a route change until a save ends without an error.
    test: tests/pageForm.test.ts
  - id: R8
    text: A submit with natively required fields shows every field's own message and focuses the first wrong one.
    test: tests/requiredFields.test.ts
a11y:
  pattern: Native form with a fieldset that disables the fields while busy, a status for unsaved changes and an alert for a failed save
  keyboard: Tab through the fields; Enter in a field submits; the discard question starts on Keep editing
consumers:
  - demo/examples/PageFormExample.vue
  - demo/examples/PageTemplatesExample.vue
static_twin: none
alternatives_rejected:
  - { option: sending the form to the server natively, reason: "the app saves through its own API, so the submit is turned into an event" }
  - { option: the page saving by itself from a promise prop, reason: "apps save through their query layer, which already has busy and error to pass" }
sources: []
---

Use it to create or edit a record that is saved as a whole. Pass `model` for the unsaved-changes question, `busy` and
`save-error` from the save. Do not use it for settings that save one by one: `UiPageSettings` with `UiSettingsCard` does
that. A page that already calls `useFormGuard` passes no `model`, so it is not asked twice.
