---
component: DiscardDialog
status: stable
since: "0.56.0"
why: >-
  Closing a form with unsaved edits must not lose them by accident, and every form should ask the same question with the
  same safe default instead of each app writing its own.
requirements:
  - id: R1
    text: Asks only when the form has changed, and Discard then closes the form.
    test: tests/dialogs.test.ts
  - id: R2
    text: Puts Keep editing first and focused, so that a reflex Enter keeps the edits, and names the question.
    test: tests/dialogs.test.ts
  - id: R3
    text: One Esc on a dirty guarded form leaves the question open and a second Esc returns to the form.
    test: tests/formDialogs.test.ts
a11y:
  pattern: WAI-ARIA APG modal dialog
  keyboard: Focus starts on Keep editing, Tab moves to Discard, Escape keeps editing
consumers: ["a consumer app"]
static_twin: none
alternatives_rejected: []
sources:
  - docs/user-stories.md
  - https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/
---

Use it together with `useUnsavedGuard` for a hand-made dialog form; `UiFormDialog` already asks this when given a
guard. Do not use it to confirm an action such as a delete, that is `UiConfirmDialog`.
