---
component: UiErrorPage
status: stable
since: "0.56.0"
why: >-
  When a page cannot be shown, the person needs to read in plain words what happened and have a way on, the same way
  for a missing page, no access, no connection and a failure.
requirements:
  - id: R1
    text: Each kind (not-found, offline, error, forbidden) has its own title and default actions
    test: tests/shell.test.ts
  - id: R2
    text: Retry and Home emit retry and home, and an empty actions list shows no button
    test: tests/shell.test.ts
  - id: R3
    text: The title, text and heading level can be replaced, and the actions slot adds its own content
    test: tests/shell.test.ts
  - id: R4
    text: A Report button appears only when actions asks for it, and emits report
    test: tests/problemReport.test.ts
a11y:
  pattern: A section with a heading, a paragraph and native buttons; the illustration is hidden from assistive technology
  keyboard: Tab reaches the buttons in order, Enter or Space presses one
consumers:
  - demo/examples/ErrorPagesExample.vue
static_twin: none
alternatives_rejected: []
sources:
  - https://www.w3.org/WAI/WCAG22/Understanding/headings-and-labels.html
---

Use it in place of the page content when the whole page has nothing to show. Do not use it when only one part of a page
failed or when an action failed and the page is still usable (UiErrorSnack or a banner fits there).
