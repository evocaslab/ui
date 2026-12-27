---
component: UiQuantityField
status: stable
since: "0.56.0"
why: >-
  Amounts are typed with a comma or a dot and must not drift as binary fractions, so the field accepts both and keeps
  the value as integer thousandths, with null for an amount left to the eye.
requirements:
  - id: R1
    text: "A comma or a dot is accepted and the model is an integer number of thousandths; empty is null."
    test: tests/quantityField.test.ts
  - id: R2
    text: "Buttons and Up and Down step by 50 for grams and 1 for pieces, never below zero."
    test: tests/quantityField.test.ts
  - id: R3
    text: "Text that is not a quantity is marked, leaves the model alone and is reported through v-model:invalid."
    test: tests/quantityField.test.ts
  - id: R4
    text: "Disabled turns off the input, both buttons and the arrow keys."
    test: tests/quantityField.test.ts
a11y:
  pattern: "labelled text input with step buttons"
  keyboard: "type the amount; Up and Down step it"
consumers:
  - UiNumberField
  - demo/examples/QuantityFieldExample.vue
static_twin: none
alternatives_rejected: []
sources: []
---

Use it for an amount with a unit, such as in a recipe or a stock list. Check `invalid` before saving, because the model
keeps the last good value while the text is wrong.

It is not for money, and it does not convert between units.
