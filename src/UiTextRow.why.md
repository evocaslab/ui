---
component: UiTextRow
status: stable
since: "0.82.0"
why: >-
  Text with buttons beside it was built by hand on many screens, and on a phone or with a longer translation the buttons
  squeezed the text into a narrow column. One row shape decides once that the buttons move under the text instead.
requirements:
  - id: R1
    text: Shows the text, then the actions in their own group, in reading order.
    test: tests/textRow.test.ts
  - id: R2
    text: Without actions it renders no empty actions group.
    test: tests/textRow.test.ts
  - id: R3
    text: The text keeps a minimum width, may shrink on a narrow screen, and the row wraps.
    test: tests/textRow.test.ts
a11y:
  pattern: Plain content followed by its buttons
  keyboard: Native controls in reading order
consumers:
  - demo/examples/TextRowExample.vue
static_twin: none
alternatives_rejected:
  - { option: a class only, reason: "an app would still have to know two class names and their order; the lint can point at one component" }
  - { option: a prop for the text and the buttons, reason: "the text is often a title and a note, and the buttons are the app's own" }
sources: []
---

Use it for a sentence or a title with a note that has one or two buttons of its own: a pending invitation, a connected
device, a notice with a next step. For the page's own title and main action use the header of a page template.
