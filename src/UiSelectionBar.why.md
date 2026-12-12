---
component: UiSelectionBar
status: stable
since: "0.20.0"
why: >-
  Bulk selection needs one header that says how much is selected and what can be done with it. It came from an app so
  that others do not rebuild the page checkbox, the select-all-matching step and the warnings.
requirements:
  - id: R1
    text: The page checkbox is named by what it will do and is indeterminate when only some rows are selected.
    test: tests/selection.test.ts
  - id: R2
    text: Offers all matching rows only for a full page with more rows, and Clear and the actions only with a selection.
    test: tests/selection.test.ts
  - id: R3
    text: Says when all matching rows are selected, warns when that is stale, and has no axe violations.
    test: tests/selection.test.ts
  - id: R4
    text: Keeps 44 px targets.
    test: tests/selection.test.ts
a11y:
  pattern: Named checkbox with a polite count status and buttons
  keyboard: Space toggles the page checkbox; Tab reaches the buttons and bulk actions
consumers: ["a consumer app"]
static_twin: none
alternatives_rejected: []
sources:
  - docs/changelog/2026-11-02-selection-avatar.md
---

Use it above a list whose rows can be selected for a bulk action. Do not use it where there is nothing to do with
more than one row.
