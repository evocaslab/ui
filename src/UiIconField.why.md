---
component: UiIconField
status: experimental
since: "0.87.0"
why: >-
  An app that lets a person give a thing an icon had only a list of names in a select; the person cannot see what they
  choose, and each app would build its own grid with its own keyboard behaviour.
requirements:
  - id: R1
    text: "A named radio group with No icon first; each icon is shown and read by its name in the app's language."
    test: tests/entityFields.test.ts
  - id: R2
    text: "Search narrows the grid by name and says how many are left; Enter in it does not submit the form."
    test: tests/entityFields.test.ts
  - id: R3
    text: "An emoji can be chosen from tiles or typed; text that is not one emoji blocks the submit."
    test: tests/entityFields.test.ts
  - id: R4
    text: "When the app allows it, an own picture file is emitted to the app, and the chosen one is shown and can be removed."
    test: tests/entityFields.test.ts
a11y:
  pattern: "fieldset with legend, native radio buttons"
  keyboard: "arrows switch the tabs; one Tab stop for a grid, arrows move and choose"
consumers:
  - demo/examples/EntityFieldsExample.vue
static_twin: none
alternatives_rejected:
  - option: "a custom ARIA grid with roving tabindex"
    reason: "native radios already give the keyboard and screen reader behaviour"
sources: []
---

Use it to pick one icon from a short list that the app owns, an emoji or an own picture. It draws no icon set of its own.
