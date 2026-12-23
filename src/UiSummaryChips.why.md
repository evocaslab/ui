---
component: UiSummaryChips
status: stable
since: "0.56.0"
why: >-
  A dashboard or list often shows counts that people want to click to filter, and the active filter must be visible
  without relying on colour.
requirements:
  - id: R1
    text: Each chip toggles with aria-pressed, shows its count and a check when active, and a second press clears it
    test: tests/dashboardParts.test.ts
  - id: R2
    text: Every chip is a target of at least 44 px
    test: tests/dashboardParts.test.ts
a11y:
  pattern: A group of toggle buttons
  keyboard: Tab moves between the chips, Enter or Space toggles one
consumers:
  - demo/examples/DashboardPartsExample.vue
static_twin: none
alternatives_rejected:
  - { option: marking the active chip with colour only, reason: "colour alone does not carry the state for everyone" }
sources:
  - https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html
---

Use it for a few counts that filter the content below, one at a time. Do not use it for figures that are only read
(that is UiStatCard).
