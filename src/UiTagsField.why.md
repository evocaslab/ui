---
component: UiTagsField
status: experimental
since: "0.87.0"
why: >-
  Things in several apps need free tags; a multi-select lists every option at once and cannot add a new one, so each app
  would build its own chips and suggestion list.
requirements:
  - id: R1
    text: "Suggestions not yet chosen are found by typing and added with Enter; each tag has a named remove button."
    test: tests/entityFields.test.ts
  - id: R2
    text: "A new tag is offered only when the app allows it and no tag has that text."
    test: tests/entityFields.test.ts
a11y:
  pattern: "list of chips with remove buttons and an ARIA combobox"
  keyboard: "Enter takes a suggestion; Tab reaches each remove button; focus stays near after a removal"
consumers:
  - UiEntityFields
static_twin: none
alternatives_rejected:
  - option: "UiMultiSelectField"
    reason: "it shows a fixed list and cannot create a value"
sources: []
---

Use it for short free labels. For several choices from a fixed list use `UiMultiSelectField`.
