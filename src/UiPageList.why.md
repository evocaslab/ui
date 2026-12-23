---
component: UiPageList
status: stable
since: "0.56.0"
why: >-
  A list page needs the same header, toolbar place and loading, empty and error states each time, driven by one status
  prop, while the list engine and the data stay in the app.
requirements:
  - id: R1
    text: Shows the content only when the status is ready.
    test: tests/pages.test.ts
  - id: R2
    text: Loading is a busy status with a skeleton and no content.
    test: tests/pages.test.ts
  - id: R3
    text: Empty names the entity, and error shows the given text with a Try again button that emits retry.
    test: tests/pages.test.ts
  - id: R4
    text: A slot named after a state replaces that state's default.
    test: tests/pages.test.ts
  - id: R5
    text: The toolbar stays when the list is empty, so filters can be changed, and is hidden while loading.
    test: tests/pages.test.ts
a11y:
  pattern: Page heading with a status region while loading and an alert on error
  keyboard: Native controls in reading order; Enter or Space presses Try again
consumers:
  - demo/examples/PageTemplatesExample.vue
static_twin: none
alternatives_rejected:
  - { option: the template fetching or filtering the data, reason: "templates are layout and states only; the list engine and the data stay in the app" }
sources: []
---

Use it for a page whose main content is a list or table, with `UiListToolbar` in the toolbar slot. Do not use it for
one record (that is `UiPageDetail`) or a grid of widgets (`UiPageDashboard`).
