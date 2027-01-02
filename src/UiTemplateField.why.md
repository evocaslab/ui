---
component: UiTemplateField
status: experimental
since: "0.93.0"
why: >-
  Apps let people write message or name templates with placeholders. Each would draw its own text area, list of
  placeholders, mistakes and preview, and they would not work the same by keyboard.
requirements:
  - id: R1
    text: A placeholder goes in at the cursor by mouse and by keyboard, and the field of a list's item can bring its loop
    test: tests/templateField.test.ts
  - id: R2
    text: The preview follows the template, and with a mistake the last good one stays, marked as old
    test: tests/templateField.test.ts
  - id: R3
    text: An unknown placeholder and every mistake are said in words with their line, and move the cursor there
    test: tests/templateField.test.ts
  - id: R4
    text: It takes the props every field takes, and its attributes go to the text area
    test: tests/fieldContract.test.ts
a11y:
  pattern: A labelled text area, a named group of insert buttons with a search, and a list of mistakes it is described by
  keyboard: Tab reaches the text area, the mistakes, the search and each placeholder; Enter or Space inserts; Enter in the search inserts the first match
consumers:
  - demo/examples/TemplateFieldExample.vue
static_twin: none
alternatives_rejected:
  - { option: the field renders the template itself, reason: "the app owns its data, number formats and layout; the field stays small without an engine" }
  - { option: completion while typing inside the braces, reason: "a list with a search does the same and works with a screen reader and on a phone" }
sources: []
---

Use it where a person writes a template over the app's own data. For plain multi-line text use `UiTextField` with
`multiline`.
