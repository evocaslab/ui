---
component: UiChipFilter
status: stable
since: "0.69.0"
why: >-
  A short set of skills, tags or topics reads best as chips grouped by tabs with a sentence for the one tapped; a
  hand-made version usually loses the tab keys, the pressed state or the announcement of the detail.
requirements:
  - id: R1
    text: A tab shows only its group's chips, "All" shows every chip, and the tabs move with the arrow, Home and End keys
    test: tests/chipFilter.test.ts
  - id: R2
    text: A chip is a toggle button; pressing it shows its detail in a polite live line and pressing it again clears it
    test: tests/chipFilter.test.ts
  - id: R3
    text: Changing the tab drops a selection that is no longer shown
    test: tests/chipFilter.test.ts
  - id: R4
    text: The filter passes axe and its buttons are at least 44 px
    test: tests/chipFilter.test.ts
a11y:
  pattern: WAI-ARIA tabs (automatic activation) over a group of toggle buttons with a polite live detail line
  keyboard: Left, Right, Home and End move between tabs; Tab leaves for the chips; Enter or Space toggles a chip
consumers:
  - demo/examples/ChipFilterExample.vue
static_twin: none
alternatives_rejected:
  - { option: a select that filters, reason: it hides the chips and needs two taps where the tabs need one }
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/tabs/
---

Use it for a short list (a few dozen chips at most) with a sentence of detail per chip. For a long or searchable list use
a list view with filters.
