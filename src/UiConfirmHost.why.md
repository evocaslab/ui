---
component: UiConfirmHost
status: stable
since: "0.56.0"
why: >-
  Code that is about to act should be able to await a yes or no in one line, without every page declaring its own
  dialog and open state; this is the single place where that question is shown.
requirements:
  - id: R1
    text: Shows the question asked through the confirm store and resolves it true on confirm and false on cancel.
    test: tests/shell.test.ts
  - id: R2
    text: Escape answers no.
    test: tests/shell.test.ts
  - id: R3
    text: A new question counts the unanswered earlier one as no.
    test: tests/shell.test.ts
a11y:
  pattern: WAI-ARIA APG modal dialog (through UiConfirmDialog)
  keyboard: Enter confirms, Escape cancels
consumers:
  - UiConfirmDialog
static_twin: none
alternatives_rejected: []
sources: []
---

Mount it once near the root, inside `v-app`, and ask with `useConfirm().confirm(...)`. Use `UiConfirmDialog` directly
when the question needs its own fields or has to show the progress of the work.
