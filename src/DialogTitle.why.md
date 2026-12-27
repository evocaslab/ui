---
component: DialogTitle
status: stable
since: "0.56.0"
why: >-
  Every dialog needs the same title bar: it names the dialog and carries moving, full screen and closing, so that no
  dialog in an app redraws these controls or leaves them without an accessible name.
requirements:
  - id: R1
    text: Its text is the accessible name of the dialog it sits in.
    test: tests/dialogs.test.ts
  - id: R2
    text: Shows a close button, with an accessible name, only when the dialog gives it a way to close.
    test: tests/dialogBehavior.test.ts
  - id: R3
    text: Double-clicking the title toggles full screen and the choice is remembered per dialog; a double-click on a control inside it does not.
    test: tests/dialogBehavior.test.ts
  - id: R4
    text: Dragging the title moves the dialog; a tiny wobble, a press on a button or a secondary mouse button does not start a drag.
    test: tests/dialogBehavior.test.ts
  - id: R5
    text: A non-expandable dialog has no full-screen button and no double-click expand.
    test: tests/dialogBehavior.test.ts
a11y:
  pattern: WAI-ARIA APG modal dialog (title as the dialog label)
  keyboard: The full-screen and close buttons are reached with Tab and pressed with Enter or Space; dragging is pointer only and only repositions
consumers:
  - DiscardDialog
  - MovableDialog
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

Use it as the first child of the card inside `MovableDialog`. Outside such a dialog it is only a plain title, so do not
use it as a page or section heading.
