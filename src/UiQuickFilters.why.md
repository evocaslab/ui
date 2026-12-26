---
component: UiQuickFilters
status: stable
since: "0.56.0"
why: >-
  Common filters such as "Mine" or "Needs review" should take one click, not a trip into the filters panel. The list
  definition names them and each chip shows its row count.
requirements:
  - id: R1
    text: Each chip is a toggle button with a count; a first click sets its filters and a second one clears them.
    test: tests/quickFilters.test.ts
  - id: R2
    text: Renders nothing when the definition has no quick filters.
    test: tests/quickFilters.test.ts
  - id: R3
    text: Sits in the toolbar's find group with no axe violations.
    test: tests/quickFilters.test.ts
a11y:
  pattern: Named group of toggle buttons with aria-pressed
  keyboard: Tab to the group; Enter or Space toggles a chip
consumers:
  - UiListToolbar
static_twin: none
alternatives_rejected: []
sources: []
---

Use it for a handful of fixed filter sets that people reach for often. For free choice use UiFiltersPanel, and for
sets a user names themselves use saved filters in UiSavedViewsMenu.
