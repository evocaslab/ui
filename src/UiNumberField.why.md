---
component: UiNumberField
status: stable
since: "0.69.0"
why: >-
  Forms need a plain count or decimal with limits and a numeric model. A native number input loses a comma in some
  locales, changes on a mouse wheel and reports no text for a bad entry, and UiQuantityField is integer thousandths.
requirements:
  - id: R1
    text: "A comma or a dot is accepted and the model is a number; empty is null."
    test: tests/numberField.test.ts
  - id: R2
    text: "Text out of min and max, with too many decimals or not a number is said in words, keeps the model and fails validation."
    test: tests/numberField.test.ts
  - id: R3
    text: "Buttons and the arrow, page, Home and End keys step inside min and max without float drift."
    test: tests/numberField.test.ts
  - id: R4
    text: "It joins a v-form, so validate() and reset() cover it."
    test: tests/numberField.test.ts
a11y:
  pattern: "spinbutton with step buttons"
  keyboard: "type the number; Up and Down step it, PageUp and PageDown by ten steps, Home and End go to the limits"
consumers:
  - demo/examples/NumberFieldExample.vue
static_twin: none
alternatives_rejected:
  - option: "a native input type=number"
    reason: "browsers disagree on the decimal mark, the wheel changes the value and bad text reads as empty"
  - option: "a decimal mode of UiQuantityField"
    reason: "its model is integer thousandths with a unit; changing it would break consumers"
sources:
  - "https://www.w3.org/WAI/ARIA/apg/patterns/spinbutton/"
---

Use it for a count, a weight or a rate that the app keeps as a number.

It is not for money, and it shows no unit and no digit grouping.
