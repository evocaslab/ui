---
component: UiIcon
status: experimental
since: "0.86.0"
why: >-
  Apps with their own icon set each wrote the same small component around a path: one part draws it, hidden from
  assistive tech unless it is given a name.
requirements:
  - id: R1
    text: It draws a given path, or a name of the provided set, and nothing for an unknown name
    test: tests/uiIcon.test.ts
  - id: R2
    text: It is decorative by default and an image with a name when labelled
    test: tests/uiIcon.test.ts
  - id: R3
    text: Size and stroke can be set
    test: tests/uiIcon.test.ts
a11y:
  pattern: Decorative SVG (aria-hidden), or role=img with aria-label when it carries the meaning alone
  keyboard: Never focusable
consumers:
  - demo/examples/IconExample.vue
static_twin: none
alternatives_rejected:
  - option: More names in the kit's UI_ICONS
    reason: An app's set is its own drawing, outline on a 24 grid, while the kit's icons are filled and named by meaning.
sources: []
---

Use it for an icon beside a text or inside a button that has its own name. Label it only when nothing else says what
it means.
