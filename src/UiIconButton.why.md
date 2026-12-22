---
component: UiIconButton
status: stable
since: "0.74.0"
why: >-
  An icon-only button repeated on every row of a list needs a row-specific name and a tooltip every time; one part keeps
  that right in each app.
requirements:
  - id: R1
    text: The button is named by `name` and described by its tooltip, and passes clicks through
    test: tests/actionButtons.test.ts
  - id: R2
    text: A danger or disabled button is marked in its class and attribute
    test: tests/actionButtons.test.ts
a11y:
  pattern: A native button with aria-label and a tooltip as its description
  keyboard: Tab reaches it, Enter or Space acts, the tooltip opens on focus
consumers: [demo/examples/ActionButtonsExample.vue]
static_twin: none
alternatives_rejected:
  - { option: the title attribute as the tip, reason: "it shows on hover only, never on keyboard focus" }
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/button/
---

Use it for the repeated action of a row. For one labelled action use `UiActionButton`.
