---
component: UiEntityMark
status: experimental
since: "0.87.0"
why: >-
  Lists, menus and headings show an entity's icon on its colour, and each app had to pick a readable ink and an edge
  for light and dark themes by itself.
requirements:
  - id: R1
    text: "The icon or emoji, else the first letter of the name, in black or white by the colour's lightness; decorative unless labelled."
    test: tests/entityFields.test.ts
a11y:
  pattern: "decorative span, or an image with a name"
  keyboard: "none: it is not interactive"
consumers:
  - demo/examples/EntityFieldsExample.vue
static_twin: none
alternatives_rejected: []
sources: []
---

Use it beside a name. It never stands alone as the only way to tell which entity it is.
