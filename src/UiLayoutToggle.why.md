---
component: UiLayoutToggle
status: stable
since: "0.56.0"
why: >-
  A page that manages its own table still needs the cards or table switch. This is only that switch, a group of toggle
  buttons bound with v-model, with no list engine behind it.
requirements:
  - id: R1
    text: Is a group of pressed buttons that switches the model between cards and table.
    test: tests/listHelpers.test.ts
a11y:
  pattern: Group of toggle buttons with aria-pressed
  keyboard: Tab to a button; Enter or Space presses it
consumers:
  - demo/examples/ListHelpersExample.vue
static_twin: none
alternatives_rejected: []
sources: []
---

Use it on a screen that holds the layout itself. With a list definition use UiViewMenu, which also shows the options
of the current layout.
