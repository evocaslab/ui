---
component: UiLazySection
status: stable
since: "0.56.0"
why: >-
  A long page should not start the requests of sections the user has not scrolled to, and should not jump when they
  appear.
requirements:
  - id: R1
    text: Holds the given height, hidden from assistive technology, and renders the slot when it nears the viewport.
    test: tests/listHelpers.test.ts
  - id: R2
    text: Renders at once where IntersectionObserver is missing.
    test: tests/listHelpers.test.ts
a11y:
  pattern: No role; the placeholder is hidden from assistive technology
  keyboard: No controls of its own
consumers:
  - demo/examples/ListHelpersExample.vue
static_twin: none
alternatives_rejected: []
sources: []
---

Use it around a heavy section low on a page, with a `height` close to the real one. Do not use it for content that must
be found by in-page search or read right away: it is not in the page until it scrolls near.
