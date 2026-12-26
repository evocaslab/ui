---
component: UiSelectField
status: stable
since: "0.56.0"
why: >-
  A choice from a short list that looks and reads like the other fields but stays a native select, so the platform's
  own list, keyboard and screen reader support apply.
requirements:
  - id: R1
    text: "It is a native select linked to its label, with options bound by v-model."
    test: tests/selectField.test.ts
  - id: R2
    text: "A placeholder is the empty value and cannot be picked back when the field is required."
    test: tests/selectField.test.ts
  - id: R3
    text: "The hint and every error are described on the select, which is marked invalid."
    test: tests/selectField.test.ts
  - id: R4
    text: "Number option values stay numbers in the model."
    test: tests/selectField.test.ts
  - id: R5
    text: "It takes focus in Tab order and passes disabled to the select."
    test: tests/selectField.test.ts
a11y:
  pattern: "native select with a label"
  keyboard: "the platform's select keys"
consumers:
  - UiMultiSelectField
  - demo/examples/SelectFieldExample.vue
static_twin: none
alternatives_rejected: []
sources: []
---

Use it when a person picks one value from a short, known list.

A long list that needs searching belongs in a combobox, and several values are `UiMultiSelectField`.
