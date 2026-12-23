---
component: UiFileInput
status: stable
since: "0.56.0"
why: >-
  Every place that takes a file should work the same way: a real button opens the picker, drop and paste are
  enhancements, and one set of checks covers all three, instead of each app writing its own hidden input and zone.
requirements:
  - id: R1
    text: "A real button opens the hidden input, which is reset after a choice."
    test: tests/fileInput.test.ts
  - id: R2
    text: "Dropped and pasted files pass the same checks, refused ones are listed with a reason, and pasted text is left alone."
    test: tests/fileInput.test.ts
  - id: R3
    text: "Page-wide paste works when asked for, but not inside text fields, and stops on unmount."
    test: tests/fileInput.test.ts
  - id: R4
    text: "A disabled input takes nothing."
    test: tests/fileInput.test.ts
  - id: R5
    text: "Items given by the app are listed with progress, cancel, retry, remove and a preview slot."
    test: tests/fileInput.test.ts
  - id: R6
    text: "The zone has a name and description, item buttons are at least 44 px and it passes axe."
    test: tests/fileInput.test.ts
  - id: R7
    text: "The size limit line can be reworded or hidden, and binary units show a 20 MiB limit as 20 MB everywhere."
    test: tests/fileInput.test.ts
a11y:
  pattern: "button plus hidden file input; drop and paste are never the only way"
  keyboard: "Tab to the button, Enter or Space opens the picker"
consumers:
  - UiImportDialog
  - demo/examples/FileInputExample.vue
static_twin: none
alternatives_rejected:
  - { option: "a drop zone as the only control", reason: "drop zones are not keyboard or screen reader operable" }
sources:
  - docs/changelog/2026-11-archive.md
  - the org's file-upload-ui practice
---

Use it wherever a person adds a file. The app owns the files and the upload: it passes items back with their progress.
The `accept`, size and count checks are a courtesy and the server must check again.

An app that builds its own zone can reuse `checkFiles` and the other helpers.
