---
component: UiSavedViewsMenu
status: stable
since: "0.56.0"
why: >-
  People set up the same search, sort and filters again and again. They save them under a name here, as a whole view or
  as a filter set that keeps the current sort and layout.
requirements:
  - id: R1
    text: Saves the current query under a name and applies a saved view.
    test: tests/savedViewsMenu.test.ts
  - id: R2
    text: Arrow keys move between the entries and Enter applies; removing, by button or Delete, asks first.
    test: tests/savedViewsMenu.test.ts
  - id: R3
    text: A saved filter stores only the search and filters, and applying it keeps the sort and the layout.
    test: tests/savedFilters.test.ts
  - id: R4
    text: With pins, a view is pinned and unpinned by its name, never by its filters.
    test: tests/viewPins.test.ts
  - id: R5
    text: Opens Manage views; another user's shared view names its owner and cannot be removed or saved over.
    test: tests/manageViewsDialog.test.ts
a11y:
  pattern: Native details disclosure with a list of buttons and an inline remove confirmation
  keyboard: Arrow keys between entries, Enter applies, Delete asks to remove
consumers:
  - UiListToolbar
  - UiManageViewsDialog
static_twin: none
alternatives_rejected: []
sources:
  - docs/decisions/0002-list-engine-v2.md
---

Use it on a list a person returns to with their own settings; UiListToolbar already includes it. For sets the app
itself names for everyone use UiQuickFilters.
