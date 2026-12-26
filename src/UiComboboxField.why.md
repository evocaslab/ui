---
component: UiComboboxField
status: stable
since: "0.75.0"
why: >-
  A consumer app had a long list to pick from: a native select makes it scroll, and the library had no field that
  finds an option by typing.
requirements:
  - id: R1
    text: "It is a combobox with a listbox: typing filters the options and the arrows mark one without moving focus."
    test: tests/comboboxField.test.ts
  - id: R2
    text: "The model is always an option's value or empty, never free text."
    test: tests/comboboxField.test.ts
  - id: R3
    text: "Escape closes the list first and only then clears the choice, and a dialog around the field stays open."
    test: tests/comboboxField.test.ts
  - id: R4
    text: "The hint and errors are described on the input, and the number of matches is announced."
    test: tests/comboboxField.test.ts
a11y:
  pattern: "ARIA 1.2 editable combobox with list autocomplete"
  keyboard: "Down and Up move, Alt+Down opens, Enter takes, Escape closes then clears, Tab leaves"
consumers:
  - demo/examples/ComboboxFieldExample.vue
static_twin: none
alternatives_rejected:
  - { option: a native input with a datalist, reason: "it takes free text, cannot be styled and screen readers support it unevenly" }
  - { option: a search prop on UiSelectField, reason: "a native select cannot hold a text input" }
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/combobox/
---

Use it when a person picks one value from a list too long to scroll.

A short list is `UiSelectField`, several values are `UiMultiSelectField`, and options fetched from a server while the
person types are the pattern of `UiAddressSearch`.
