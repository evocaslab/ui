---
component: UiListExport
status: stable
since: "0.56.0"
why: >-
  Exporting a list has to follow the query and selection the person saw at the click, show progress for a small result
  and a server job for a large one, and keep that job findable after a reload.
requirements:
  - id: R1
    text: A small result is paged through the query frozen at the click, with progress, Cancel and a download
    test: tests/listExport.test.ts
  - id: R2
    text: Ticked rows are the only ones exported
    test: tests/listExport.test.ts
  - id: R3
    text: A larger result runs as one server job with a download link and expiry, and over the limit nothing starts
    test: tests/listExport.test.ts
  - id: R4
    text: A failure offers Retry and a technical message stays off the screen
    test: tests/listExport.test.ts
  - id: R5
    text: The Exports menu recovers recent jobs after a reload and deletes them
    test: tests/listExport.test.ts
  - id: R6
    text: Focus moves into the dialog, and Escape or Close returns it to the button while a server job keeps running
    test: tests/listExport.test.ts
  - id: R7
    text: Copy rows copies the selected or shown rows as tab-separated text and announces it
    test: tests/listExport.test.ts
a11y:
  pattern: A non-modal dialog opened by a button, with a native progress bar, a native details menu and a status region
  keyboard: Enter or Space opens the dialog; Tab moves through its actions; Escape inside it closes it
consumers:
  - UiListToolbar
  - demo/examples/ListExportExample.vue
static_twin: none
alternatives_rejected: []
sources:
  - https://www.w3.org/WAI/WCAG21/Understanding/status-messages.html
---

Use it for a list whose `list.exports` is set; UiListToolbar already includes it, so place it by hand only without that
toolbar. Do not use it to export data that is not a `useList` list.
