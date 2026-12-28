---
component: UiShownOnceLink
status: experimental
since: "0.84.0"
why: >-
  Invitation and reset links are given by the server only once; each app assembles a field, a copy button and a warning
  differently, and a missed warning or a silent clipboard refusal loses the link.
requirements:
  - id: R1
    text: Shows the value in a read-only field named by the label, with the note as its description, selected on focus.
    test: tests/shownOnceLink.test.ts
  - id: R2
    text: Copies the value, says the result, and reports a refused clipboard next to the button.
    test: tests/shownOnceLink.test.ts
a11y:
  pattern: Read-only text field with a description, and a button with a polite live status
  keyboard: Tab reaches the field (its text is selected), then the copy button; Enter or Space copies
consumers:
  - demo/examples/ShownOnceLinkExample.vue
static_twin: ""
alternatives_rejected:
  - { option: a copy button alone, reason: a refused clipboard leaves nothing to copy by hand and no place for the warning }
  - { option: its own dialog, reason: the invite dialog already exists and shows this as its second step }
sources: ["docs/design/people-and-access.md"]
---

Use it as the last step of an invite or reset dialog. Do not use it for a value the user can read again later: a
`UiCopyButton` next to the value is enough there.
