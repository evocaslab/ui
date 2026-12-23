---
component: UiListToolbar
status: stable
since: "0.56.0"
why: >-
  Search, filters, saved views, order and layout of a list need one set of labelled groups driven by `useList`, so every
  list page has the same controls and keyboard behaviour.
requirements:
  - id: R1
    text: The controls sit in named groups for find, views, order, layout and layout options
    test: tests/listToolbar.test.ts
  - id: R2
    text: Each group is one tab stop, and arrow keys, Home and End move inside it without taking the search box's keys
    test: tests/listToolbarRoving.test.ts
  - id: R3
    text: Typing reaches the query once after a pause, and Enter searches at once
    test: tests/listSearchIn.test.ts
  - id: R4
    text: Copy link copies the URL of the exact view, says the outcome and can be switched off
    test: tests/listShareResetStates.test.ts
  - id: R5
    text: Shown filters picks which filters the panel lists, and a filter holding a value stays on
    test: tests/shownFilters.test.ts
  - id: R6
    text: On a phone only search, Filters and More show until More unfolds the rest
    test: tests/listPhoneKeyboard.test.ts
  - id: R7
    text: Bulk buttons are disabled while an action runs
    test: tests/listGroupEdit.test.ts
  - id: R8
    text: The views and layout groups can be hidden or folded into one menu, and a single layout shows no layout group
    test: tests/listToolbarCompact.test.ts
a11y:
  pattern: A search landmark and named groups with one roving tab stop each, after the WAI-ARIA toolbar keyboard model
  keyboard: Tab and Shift+Tab move between groups; Left and Right move within one; Home and End go to its first and last control
consumers:
  - UiAuditLog
  - UiColumnsMenu
  - UiFiltersPanel
  - UiListExport
  - UiPageList
  - UiQuickFilters
  - UiSavedViewsMenu
  - UiViewMenu
static_twin: none
alternatives_rejected:
  - { option: writing the search to the query on every key, reason: "a server list should fetch once per pause, not per key" }
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/
---

Use it above a `useList` list, usually with UiListView. Do not use it for a table the page manages itself without
`useList`; it reads everything from the list.
