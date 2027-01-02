---
component: UiLazySection
status: stable
since: "0.56.0"
why: >-
  A long page should defer requests inside below-the-fold sections until the user scrolls near them, while reserving
  height so the page does not jump.
requirements:
  - id: R1
    text: Holds the given height, hidden from assistive technology, and renders the slot when it nears the viewport.
    test: tests/listHelpers.test.ts
  - id: R2
    text: Renders at once where IntersectionObserver is missing.
    test: tests/listHelpers.test.ts
a11y:
  pattern: No role; the placeholder is hidden from assistive technology with aria-hidden="true"
  keyboard: No controls of its own
consumers:
  - demo/examples/ListHelpersExample.vue
static_twin: none
alternatives_rejected:
  - { option: always mount every section immediately, reason: "fires requests for heavy sections the user may never scroll to" }
  - { option: omit the placeholder height, reason: "causes layout shift when deferred content renders" }
evidence:
  - "`src/UiLazySection.vue` observes the placeholder with `rootMargin`, disconnects once intersecting, and defaults `shown` to true when `IntersectionObserver` is undefined"
  - "`tests/listHelpers.test.ts` proves immediate fallback without `IntersectionObserver`, `aria-hidden` placeholder height and reveal on intersection"
reopen_when: a section must be discoverable by browser find-in-page before scrolling (where `hidden="until-found"` would be needed instead of conditional rendering)
sources: []
---

Use it around a heavy section low on a page, with a `height` close to the real one. Do not use it for content that must
be found by in-page search or read right away: it is not in the page until it scrolls near.
