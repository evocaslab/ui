---
component: UiFormDialog
status: stable
since: "0.56.0"
why: >-
  Editing in a dialog has the same traps in every app (double submit, lost edits, errors the user does not see, no
  keyboard submit), and one frame around the fields handles them so apps write only the fields.
requirements:
  - id: R1
    text: Focuses the first field once the dialog has opened.
    test: tests/formDialogs.test.ts
  - id: R2
    text: Submits with Enter, Ctrl+Enter and the button, and drops a submit while busy or invalid.
    test: tests/formDialogs.test.ts
  - id: R3
    text: With a guard, Cancel or Escape on a changed form asks before dropping the edits.
    test: tests/formDialogs.test.ts
  - id: R4
    text: A submit with errors focuses the first field in error and emits no submit.
    test: tests/formDialogs.test.ts
a11y:
  pattern: WAI-ARIA APG modal dialog, error in an alert region
  keyboard: Enter or Ctrl+Enter submits, Escape cancels
consumers:
  - UiStepUpDialog
  - UiTotpSetup
static_twin: none
alternatives_rejected: []
sources:
  - DESIGN.md
  - docs/user-stories.md
  - https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/
---

Use it to create or edit a record without leaving the page. Do not use it for a plain yes or no question or for a
read-only view, and give a long, multi-step form its own page.
