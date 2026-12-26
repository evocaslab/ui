---
component: UiDetailsDialog
status: stable
since: "0.56.0"
why: >-
  Looking at one record from a list needs the same label and value layout everywhere, and values that come from data
  must not turn into dangerous links.
requirements:
  - id: R1
    text: Renders sections of labels and values with links and chips, says when a value is not set, and Close closes it.
    test: tests/formDialogs.test.ts
  - id: R2
    text: A `javascript:` or `data:` address is plain text, never a link.
    test: tests/formDialogs.test.ts
  - id: R3
    text: The app can render links itself through the `link` slot.
    test: tests/formDialogs.test.ts
a11y:
  pattern: WAI-ARIA APG modal dialog
  keyboard: Tab moves through the links and buttons, Escape closes
consumers:
  - demo/examples/FormDialogsExample.vue
  - demo/examples/LongLabelDialogsExample.vue
static_twin: none
alternatives_rejected: []
sources:
  - docs/user-stories.md
  - https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/
---

Use it for a read-only view of one record. Do not use it to edit values, that is `UiFormDialog`.
