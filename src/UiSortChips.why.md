---
component: UiSortChips
status: stable
since: "0.56.0"
why: >-
  Lists need sorting by several fields in an order the person can see and change. Each level is a chip that flips
  direction, moves or is removed, with buttons so that reordering never needs dragging.
requirements:
  - id: R1
    text: Flips and adds levels, and removes one only when there are several.
    test: tests/listHelpers.test.ts
  - id: R2
    text: Reorders levels by button.
    test: tests/listHelpers.test.ts
  - id: R3
    text: Keeps focus on the moved level.
    test: tests/listHelpers.test.ts
a11y:
  pattern: Chips made of buttons, with a named select to add a level
  keyboard: Tab to a button; Enter or Space activates; focus follows a moved level
consumers: ["a consumer app"]
static_twin: none
alternatives_rejected:
  - { option: drag as the only way to reorder, reason: no keyboard path }
  - { option: a bare "+" button to add a level, reason: it does not say what it adds }
sources:
  - docs/decisions/0002-list-engine-v2.md
---

Use it for an ordered list of sort levels, for example in the order slot of UiListToolbar. For a single sort order use
the sort control in UiViewMenu or the table headers.
