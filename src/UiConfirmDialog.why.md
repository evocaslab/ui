---
component: UiConfirmDialog
status: stable
since: "0.56.0"
why: >-
  A destructive or irreversible action needs a question that names what it acts on, defaults to the safe answer and
  cannot be dismissed while the work runs; the library gives every app that behaviour instead of ad hoc dialogs.
requirements:
  - id: R1
    text: The confirm button's accessible name includes the target.
    test: tests/shell.test.ts
  - id: R2
    text: Focuses Cancel for a destructive question and the confirm button otherwise.
    test: tests/shell.test.ts
  - id: R3
    text: While busy the buttons are disabled and no way of closing works.
    test: tests/shell.test.ts
  - id: R4
    text: With `confirmValue`, confirm stays disabled until the typed text equals the value.
    test: tests/shell.test.ts
  - id: R5
    text: A guard that says no keeps the dialog open on Cancel, Escape and a click outside.
    test: tests/confirmGuard.test.ts
  - id: R6
    text: Ctrl+Enter confirms from a field, and `closeOnConfirm` false keeps the dialog open for the app to close.
    test: tests/shell.test.ts
a11y:
  pattern: WAI-ARIA APG modal dialog, error in an alert region
  keyboard: Enter or Ctrl+Enter confirms, Escape cancels
consumers:
  - UiConfirmHost
  - UiNativeConfirmDialog
static_twin: none
alternatives_rejected: []
sources:
  - DESIGN.md
  - https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/
---

Use it for a question before an action, directly or through `useConfirm` with `UiConfirmHost`. Do not use it to edit
data, that is `UiFormDialog`, and prefer an undo toast when the action can simply be reverted.
