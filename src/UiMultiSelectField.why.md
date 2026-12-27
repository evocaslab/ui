---
component: UiMultiSelectField
status: stable
since: "0.69.0"
why: >-
  Forms and editable tables need several choices from a short list. A native multiple select needs modifier keys and is
  unusable on many phones, and widening the model of UiSelectField would break the types of its consumers.
requirements:
  - id: R1
    text: "The chosen values are chips in a combobox button named by the visible label."
    test: tests/multiSelectField.test.ts
  - id: R2
    text: "The model keeps the values' types and the options' order."
    test: tests/multiSelectField.test.ts
  - id: R3
    text: "The keyboard opens, moves, toggles and closes the list and focus returns to the button."
    test: tests/multiSelectField.test.ts
  - id: R4
    text: "The list floats above a clipping parent and closes on a press outside."
    test: e2e/form-controls.spec.ts
  - id: R5
    text: "Rules get the array, and the message is described on the button."
    test: tests/multiSelectField.test.ts
a11y:
  pattern: "combobox button that opens a dialog of checkboxes"
  keyboard: "Enter, Space, Down or Up opens; Up, Down, Home, End move; Space toggles; Escape or Enter closes"
consumers:
  - UiSelectField
  - demo/examples/MultiSelectFieldExample.vue
static_twin: none
alternatives_rejected:
  - option: "a multiple mode of UiSelectField"
    reason: "its model type would become a value or an array, which breaks v-model type checks in existing apps"
  - option: "a native select with the multiple attribute"
    reason: "needs Ctrl or long press to pick several and shows no chips"
  - option: "an ARIA listbox with aria-multiselectable"
    reason: "native checkboxes bring their own state, keys and screen reader support"
sources:
  - "https://www.w3.org/WAI/ARIA/apg/patterns/combobox/"
---

Use it when a person picks several values from a short, known list.

It has no search and no free entry; a long list needs a searchable control.
