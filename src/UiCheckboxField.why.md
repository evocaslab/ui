---
component: UiCheckboxField
status: stable
since: "0.77.0"
why: >-
  Apps built the same labelled checkbox and toggle switch by hand repeatedly. One native control keeps the 44 px
  target, visible label, hint, error linking, form rules and forced-colors styling consistent in every app.
requirements:
  - id: R1
    text: "The label is linked to a native checkbox and toggles v-model with Space and click."
    test: tests/checkboxField.test.ts
  - id: R2
    text: "Switch mode sets role=switch and aria-checked while keeping native keyboard behaviour."
    test: tests/checkboxField.test.ts
  - id: R3
    text: "Hint and every error are linked with aria-describedby and errors set aria-invalid."
    test: tests/checkboxField.test.ts
  - id: R4
    text: "Indeterminate mode sets the DOM indeterminate property for checkbox mode."
    test: tests/checkboxField.test.ts
  - id: R5
    text: "Both variants pass axe checks with hint, error and disabled states."
    test: tests/checkboxField.test.ts
a11y:
  pattern: "native checkbox input (role=switch in switch variant) with a visible label and aria-describedby"
  keyboard: "Tab reaches the control; Space toggles it"
consumers:
  - demo/examples/CheckboxFieldExample.vue
static_twin: none
alternatives_rejected:
  - { option: "a div with role=switch and click handlers", reason: "a native checkbox gives Space handling, form submission and screen-reader semantics for free" }
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/switch/examples/switch-checkbox/
---

Use it for boolean choices and on/off settings where a visible label, hint, error or `v-form` rules are needed.

Use `variant="switch"` for an immediate toggle setting and the default checkbox variant for a choice saved with a form.
