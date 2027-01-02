---
component: UiIconButton
status: stable
since: "0.74.0"
why: >-
  An icon-only button repeated on every row of a list needs a row-specific accessible name and a keyboard-reachable
  tooltip every time; one shared button enforces both.
requirements:
  - id: R1
    text: The button is named by `name` and described by its tooltip, and passes clicks through
    test: tests/actionButtons.test.ts
  - id: R2
    text: A danger or disabled button is marked in its class and attribute
    test: tests/actionButtons.test.ts
  - id: R3
    text: While busy it shows a spinner, keeps its name and focus, and ignores presses
    test: tests/actionButtons.test.ts
a11y:
  pattern: Native button with aria-label and a UiTooltip referenced by aria-describedby
  keyboard: Tab reaches it, Enter or Space acts, the tooltip opens on focus
consumers: [demo/examples/ActionButtonsExample.vue]
static_twin: none
alternatives_rejected:
  - { option: the title attribute as the tip, reason: "it shows on hover only, never on keyboard focus" }
  - { option: reuse UiActionButton without a slot, reason: "icon-only buttons must require both a row-specific `name` and a visible `tip`" }
evidence:
  - "`src/UiIconButton.vue` requires `icon`, `name` and `tip`, wraps the button in `UiTooltip` defaulting to `placement=\"end\"` so stacked rows are not covered, and uses `holdPress` when busy"
  - "`tests/actionButtons.test.ts` proves `aria-label`, `aria-describedby`, busy focus retention and danger/disabled state"
reopen_when: a consumer needs an icon-only toggle button with `aria-pressed` or a menu trigger with `aria-expanded`
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/button/
---

Use it for the repeated action of a row. For one labelled action use `UiActionButton`.
