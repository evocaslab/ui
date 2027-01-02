---
component: UiSortChips
status: stable
since: "0.56.0"
why: >-
  Lists need multi-field sorting in an order the person can see, flip and reorder with buttons rather than dragging.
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
  pattern: Group of chips made of native buttons (with optional UiHelpHint), plus a named select to add a level
  keyboard: Tab to a button or select; Enter or Space activates; focus follows a moved level to the same move button or the opposite one at an end
consumers:
  - UiListToolbar
static_twin: none
alternatives_rejected:
  - { option: drag as the only way to reorder, reason: "no keyboard path" }
  - { option: a bare "+" button to add a level, reason: "it does not say what it adds" }
evidence:
  - "`docs/decisions/0002-list-engine-v2.md` defines ordered sort levels, button reordering and the named add select"
  - "`tests/listHelpers.test.ts` proves flipping, adding, removing only when several exist, button reordering and focus retention"
reopen_when: apps need more than a few sort levels or want drag-to-reorder alongside the earlier/later buttons
sources:
  - docs/decisions/0002-list-engine-v2.md
---

Use it for an ordered list of sort levels, for example in the order slot of `UiListToolbar`. For a single sort order use
the sort control in `UiViewMenu` or the table headers.
