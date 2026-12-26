---
component: UiPageBlock
status: stable
since: "0.78.0"
why: >-
  Pages built from the templates still looked unfinished, because each app wrote its own cards with other paddings,
  borders and heading sizes. One titled block with two layouts for its content covers most of what a page shows.
requirements:
  - id: R1
    text: Is a section labelled by its own second-level heading.
    test: tests/pageBlocks.test.ts
  - id: R2
    text: The more link emits navigate on a plain click and stays a normal link for a click with a modifier key.
    test: tests/pageBlocks.test.ts
  - id: R3
    text: Takes two columns or the whole row of a dashboard on request.
    test: tests/pageBlocks.test.ts
a11y:
  pattern: A region labelled by its heading
  keyboard: Native links in reading order
consumers:
  - demo/examples/PageHomeExample.vue
  - demo/examples/PageDetailExample.vue
  - demo/examples/PageFormExample.vue
static_twin: src/static/pages.css
alternatives_rejected:
  - { option: a component for every row and fact, reason: "a list and a definition list with classes are the same markup in Vue and in a static page" }
sources: []
---

Use it for a titled part of a page: a short list, the facts of a record, a group of form fields. Do not put a card
inside it, and use `UiStatCard` for a single figure.
