---
component: UiLayoutToggle
status: stable
since: "0.56.0"
why: >-
  A page that manages its own table still needs a two-state cards/table switch without adopting `useList` or
  `UiViewMenu`.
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
alternatives_rejected:
  - { option: a single icon button that flips between views, reason: "hides the alternative view until clicked" }
  - { option: require UiViewMenu, reason: "UiViewMenu expects a list definition and layout options that a standalone page does not have" }
evidence:
  - "`src/UiLayoutToggle.vue` renders a `role=\"group\"` with two native buttons using `aria-pressed` bound to `v-model`"
  - "`tests/listHelpers.test.ts` proves pressed state, model switching and axe compliance"
reopen_when: standalone pages need a third layout mode beyond cards and table, or layout-specific options inside the switch
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/button/
---

Use it on a screen that holds the layout itself. With a list definition use `UiViewMenu`, which also shows the options
of the current layout.
