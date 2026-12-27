---
component: UiManageViewsDialog
status: stable
since: "0.68.0"
why: >-
  The saved views menu applies and saves; tidying them up (a better name, another order, a copy to try a change on,
  who else sees it) needs room that a disclosure does not have.
requirements:
  - id: R1
    text: Reorders with move up and move down buttons; focus stays on the view and the new place is announced.
    test: tests/manageViewsDialog.test.ts
  - id: R2
    text: Renames in place; a taken name is refused with a reason, Escape leaves the field and not the dialog, a pin follows.
    test: tests/manageViewsDialog.test.ts
  - id: R3
    text: Removes at once, with Undo in the dialog and, once it is closed, as a toast.
    test: tests/manageViewsDialog.test.ts
  - id: R4
    text: Shares a view with one of the app's targets or keeps it private; another user's view cannot be renamed, removed or re-shared.
    test: tests/manageViewsDialog.test.ts
  - id: R5
    text: Another user's view is never overwritten and never becomes the default by itself; order and copies are the user's.
    test: tests/manageViewsDialog.test.ts
a11y:
  pattern: Modal dialog with a list; every reorder is a button, so nothing needs dragging
  keyboard: Tab between the actions, Enter or Space presses them, Enter saves a new name, Escape cancels it or closes the dialog
consumers:
  - UiSavedViewsMenu
static_twin: none
alternatives_rejected:
  - option: Drag to reorder alone
    reason: It needs a pointer and precision.
  - option: A confirmation before removing
    reason: Undo costs less and loses nothing.
  - option: A Save button for the whole dialog
    reason: Each change is small and saved at once, so there is nothing to discard.
sources:
  - docs/decisions/0002-list-engine-v2.md
---

UiSavedViewsMenu opens it from "Manage views"; an app that builds its own toolbar can mount it with `v-model`.
Sharing is the app's job beyond the choice: the server store returns other users' views with `owner` set and enforces
who may see and change what.
