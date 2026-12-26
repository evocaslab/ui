---
component: UiPageReading
status: stable
since: "0.78.0"
why: >-
  Lessons, guides and articles need a readable measure, a contents list and a clear way on. Apps and course sites each
  wrote their own, so the same text looked different everywhere and the contents list was often unusable on a phone.
requirements:
  - id: R1
    text: Shows the text only when the status is ready, with the shared states otherwise.
    test: tests/pageBlocks.test.ts
  - id: R2
    text: A click in the contents list moves the focus to the heading it names.
    test: tests/pageBlocks.test.ts
  - id: R3
    text: Previous and next emit navigate on a plain click, and are left out when not given.
    test: tests/pageBlocks.test.ts
a11y:
  pattern: An article with a labelled contents navigation and a labelled previous and next navigation
  keyboard: Native links and a native details element; the focus follows a contents link to its heading
consumers:
  - demo/examples/PageReadingExample.vue
static_twin: src/static/pages.css
alternatives_rejected:
  - { option: reading the headings from the slot, reason: "a static page and the server would need a script; the app knows its sections" }
sources: []
---

Use it for a page people read from top to bottom. Do not use it for a record (`UiPageDetail`) or for settings
(`UiPageSettings`).
