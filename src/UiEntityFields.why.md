---
component: UiEntityFields
status: experimental
since: "0.87.0"
why: >-
  Several kinds of entity in an app carry the same name, description, icon and colour, and the form for them was
  written by hand each time, where a wrong colour could be saved without an error.
requirements:
  - id: R1
    text: "One group with a live preview; each field can be left out and the length limits are props."
    test: tests/entityFields.test.ts
a11y:
  pattern: "labelled fields, the fieldsets of the icon and colour fields"
  keyboard: "that of each field"
consumers:
  - demo/examples/EntityFieldsExample.vue
static_twin: none
alternatives_rejected: []
sources: []
---

Use it inside the app's own form. It saves nothing and holds no rules of the domain.
