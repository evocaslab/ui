---
component: UiPageForm
status: stable
since: "0.56.0"
why: >-
  A long form needs its Save buttons to stay in view and its fields locked while saving, on top of the header and states
  every page shares.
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
a11y:
  pattern: Native form with a fieldset that disables the fields while busy
  keyboard: Tab through the fields; Enter in a field submits
consumers:
  - demo/examples/PageTemplatesExample.vue
static_twin: none
alternatives_rejected:
  - { option: sending the form to the server natively, reason: "the app saves through its own API, so the submit is turned into an event" }
sources: []
---

Use it to create or edit a record that is saved as a whole, and pair it with `useUnsavedGuard`. Do not use it for
settings that save one by one: `UiPageSettings` with `UiSettingsCard` does that.

The buttons in the bar are the app's: disable them from the slot's `busy`.
