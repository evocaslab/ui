---
component: UiListView
status: stable
since: "0.56.0"
why: >-
  The rows of a list need one view that draws the chosen layout from one definition, with the states, selection, row
  actions and keyboard shortcuts that every list page would otherwise rebuild.
requirements:
  - id: R1
    text: The same list renders as a table, rows, cards or a board with lanes
    test: tests/listViews.test.ts
  - id: R2
    text: In a narrow box (a phone, a narrow pane) a table list shows as hairline rows, or as the app's own cards, unless phoneCards is false
    test: tests/listOwnWidth.test.ts
  - id: R3
    text: The list shortcuts search, move between rows, open, select and close in layers, and never fire while typing
    test: tests/listPhoneKeyboard.test.ts
  - id: R4
    text: The empty and error states offer the add action and a retry
    test: tests/listShareResetStates.test.ts
  - id: R5
    text: Sticky headers, resizable columns, row expand and virtual rows are opt-in from the definition
    test: tests/listTable.test.ts
  - id: R6
    text: A destructive action in the table's row menu asks for confirmation first
    test: tests/listTable.test.ts
  - id: R7
    text: Grouping and inline edit work in the table, with focus returned and a failed save shown in the cell
    test: tests/listGroupEdit.test.ts
  - id: R8
    text: The map views link rows and markers through slots that the consumer fills
    test: tests/listMap.test.ts
  - id: R9
    text: An app view renders through its slot with the visible rows
    test: tests/listAppViews.test.ts
a11y:
  pattern: A focusable named group around a native table with aria-sort, card lists or board lanes, with a modal shortcut dialog
  keyboard: "/ searches, J and K move between rows, Enter opens, X selects, Ctrl or Cmd+A selects the page, Escape closes and clears, ? lists the shortcuts"
consumers:
  - UiAuditLog
  - UiListToolbar
  - UiPageList
  - UiRowActions
static_twin: none
alternatives_rejected: []
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/table/
  - https://www.w3.org/WAI/ARIA/apg/patterns/windowsplitter/
  - https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/
---

Use it for the rows of a `useList` list, with UiListToolbar above and UiListPaging below. Do not use it for a small fixed
set of rows that needs no list state; UiDataTable takes plain columns and rows.
