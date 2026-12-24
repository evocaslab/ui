---
component: UiCheckboxField
status: stable
since: "0.77.0"
why: >-
  Apps built checkboxes and switches by hand or from another library, so labels, hints, errors and target sizes differed
  and none of them took part in the kit's form rules.
requirements:
  - id: R1
    text: A native checkbox named by its visible label, with a switch variant that has role switch.
    test: tests/checkboxField.test.ts
  - id: R2
    text: The model is a boolean, or a list that the value joins and leaves, and the box follows a parent that refuses a change.
    test: tests/checkboxField.test.ts
  - id: R3
    text: Hint, error and rules work as on the text fields, inside a Vuetify form and without Vuetify.
    test: tests/checkboxField.test.ts
  - id: R4
    text: Disabled and readonly boxes cannot be changed, and indeterminate is the native mixed state.
    test: tests/checkboxField.test.ts
  - id: R5
    text: The target is at least 44 px and Space toggles the focused box.
    test: e2e/checkbox-field.spec.ts
a11y:
  pattern: Native checkbox; WAI-ARIA switch role for the switch variant
  keyboard: Tab to the box, Space toggles
consumers:
  - demo/examples/CheckboxFieldExample.vue
static_twin: none
alternatives_rejected:
  - { option: a button with aria-pressed or a drawn box, reason: "a native input gives forms, keyboard, forced colours and screen readers for free" }
  - { option: two components for checkbox and switch, reason: "they differ only in the role and the drawing" }
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/switch/
---

Use it for one yes/no choice or a short list of ticks. Do not use it to choose one of several exclusive options, and do
not use a switch for a choice that only takes effect on Save.
