---
component: MovableDialog
status: stable
since: "0.56.0"
why: >-
  A plain `v-dialog` leaves each app to decide how a dialog moves and fills the screen, where focus goes afterwards and
  which of several open dialogs Escape closes. This wrapper settles that once for every dialog.
requirements:
  - id: R1
    text: Returns focus to the element that opened it, without stealing focus the user has already moved elsewhere.
    test: tests/dialogBehavior.test.ts
  - id: R2
    text: With several dialogs open, one Escape closes only the top one.
    test: tests/guards.test.ts
  - id: R3
    text: The page behind an open dialog is inert and is restored when the last dialog closes.
    test: tests/guards.test.ts
  - id: R4
    text: The full-screen choice is remembered per dialog name.
    test: tests/dialogBehavior.test.ts
  - id: R5
    text: A dragged dialog is centred again when it reopens or the window is resized.
    test: tests/dialogBehavior.test.ts
a11y:
  pattern: WAI-ARIA APG modal dialog
  keyboard: Escape closes the top dialog, Tab stays inside it, focus returns to the opener
consumers:
  - DialogTitle
  - DiscardDialog
  - UiAboutDialog
  - UiCommandPalette
  - UiConfirmDialog
  - UiDetailsDialog
  - UiFormDialog
  - UiImportDialog
  - UiManageViewsDialog
  - UiPageHelp
  - UiProblemReport
  - UiShortcutsHelp
static_twin: none
alternatives_rejected: []
sources:
  - docs/user-stories.md
  - https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/
---

Use it for a dialog with your own content, with `DialogTitle` as its title bar. For a yes or no question, a form or a
read-only record use `UiConfirmDialog`, `UiFormDialog` or `UiDetailsDialog`, which are built on it.
