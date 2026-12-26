---
component: UiImportDialog
status: stable
since: "0.69.0"
why: >-
  An import that writes straight away punishes a typo in row 400; checking the file first, listing every problem by row
  and importing only a clean file lets the person fix the file once.
requirements:
  - id: R1
    text: A picked file is checked without writing, and the import button stays off until the check is clean.
    test: tests/importDialog.test.ts
  - id: R2
    text: Problems are listed by row in a list, capped at maxErrors with an "and N more" line, and the result is announced in a status region.
    test: tests/importDialog.test.ts
  - id: R3
    text: A clean file imports through the app's callback, closes the dialog and emits imported; a failing callback shows an alert and keeps the dialog open.
    test: tests/importDialog.test.ts
  - id: R4
    text: The format help slot shows above the file field, and the open dialog passes axe.
    test: tests/importDialog.test.ts
a11y:
  pattern: WAI-ARIA APG modal dialog with a polite status line and a list of problems
  keyboard: Tab reaches the file button, Cancel and Import; Escape closes unless a check or import is running
consumers:
  - demo/examples/ImportDialogExample.vue
static_twin: none
alternatives_rejected:
  - { option: import with a report afterwards, reason: a half-written import is hard to undo }
  - { option: a generic CSV parser in the library, reason: "the formats and rules belong to the app, which supplies check and importer" }
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/
---

The library holds only the flow. The app parses the file in `check` (returning the row count and the problems) and
writes in `importer`; the server still validates what it receives.
