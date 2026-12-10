---
component: UiFiltersPanel
status: stable
since: "0.56.0"
why: >-
  A flat toolbar with search, filters, views, sort, layout and columns side by side read as one long line. All filters
  now sit in one disclosure with a count, and the active ones stay visible as removable chips.
requirements:
  - id: R1
    text: Holds every shown filter in one disclosure, with fields by filter kind.
    test: tests/listToolbar.test.ts
  - id: R2
    text: Shows the number of active filters and removable chips, and clears them all.
    test: tests/listToolbar.test.ts
  - id: R3
    text: A facet filter cycles off, is, is not, off, shows counts and keeps the URL in step.
    test: tests/facets.test.ts
  - id: R4
    text: A filter with loader options loads them when the panel first opens, and offers Try again on an error.
    test: tests/filterOptions.test.ts
  - id: R5
    text: Escape closes the panel and returns focus to the Filters button.
    test: tests/listToolbar.test.ts
a11y:
  pattern: Native details disclosure with fieldsets; a bottom sheet under 600 px
  keyboard: Enter or Space opens it; Tab moves through the fields; Escape closes it
consumers: ["a consumer app"]
static_twin: none
alternatives_rejected:
  - { option: keeping a consumer app's local patched toolbar, reason: the fix belongs in the shared parts }
sources:
  - docs/decisions/0002-list-engine-v2.md
---

Use it with a list definition that has filters; UiListToolbar already includes it. Do not use it for the few common
filters people click many times a day, which belong in UiQuickFilters.
