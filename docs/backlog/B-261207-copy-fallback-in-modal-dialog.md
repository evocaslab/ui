---
id: B-261207-copy-fallback-in-modal-dialog
status: todo
requested: 2026-12-07
area: product
repo: evocaslab/ui
priority: 0
size: s
---

# Copy fallback inside a modal dialog

`copyText`'s textarea fallback appends to `<body>`. Inside a modal `<dialog>` (or a dialog with a focus trap) that
textarea is outside the dialog, so it is inert or loses focus and the copy may fail on plain http. Not verified yet.

## Done when

- A browser test copies over the fallback from a button inside a modal dialog; it passes (append inside the dialog if
  the test fails first).
