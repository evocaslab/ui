---
component: UiRecordFacts
status: experimental
since: "0.93.0"
why: >-
  A detail page wrote its facts by hand beside the list of the same records, so a label, a date or a status could read
  one way in the list and another on the page. Here both come from one record definition, and so does the edit in place.
requirements:
  - id: R1
    text: It shows each field as the list shows it, and a word for an empty value
    test: tests/recordFacts.test.ts
  - id: R2
    text: The fields and their order can be named, and one value can be drawn by the page
    test: tests/recordFacts.test.ts
  - id: R3
    text: A field with edit is edited by keyboard alone; focus comes back to its button, and a status line offers Undo
    test: tests/recordFacts.test.ts
  - id: R4
    text: A failed save keeps the editor open with the reason
    test: tests/recordFacts.test.ts
  - id: R5
    text: An open editor and the notice never carry over to another record
    test: tests/recordFacts.test.ts
a11y:
  pattern: A description list; the tone of a value is an icon beside its text, and the notice is a status region
  keyboard: Tab reaches each edit button; Enter saves and Escape cancels, and both return focus to the button
consumers:
  - demo/examples/RecordExample.vue
  - demo/full/ListDetail.vue
static_twin: ui-page__facts in static/pages.css
alternatives_rejected:
  - { option: a generated detail page, reason: "pages differ in order, blocks and actions; only the facts repeat" }
  - { option: a form with every field open, reason: "most visits only read, and a form hides which values are empty" }
sources:
  - https://www.w3.org/WAI/WCAG22/Techniques/html/H40
---

Use it on a detail page or a side pane for a record that also has a list. Do not use it to edit many fields at once:
that is a form. Facts that are no fields of the record stay in the page's own markup.
