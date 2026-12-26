---
component: UiExternalLink
status: stable
since: "0.56.0"
why: >-
  A hand-written link that opens a new tab easily misses the rel attribute, the visible mark, the spoken warning or the
  scheme check, so one component carries all four for every external link.
requirements:
  - id: R1
    text: The link opens in a new tab with rel="noopener noreferrer"
    test: tests/externalLink.test.ts
  - id: R2
    text: An address with a scheme such as javascript becomes "#"
    test: tests/externalLink.test.ts
  - id: R3
    text: The accessible name carries the translated "opens in a new tab" text
    test: tests/externalLink.test.ts
  - id: R4
    text: The arrow indicator comes from CSS with an empty alternative text
    test: tests/externalLink.test.ts
a11y:
  pattern: A native link with visually hidden text that announces the new tab
  keyboard: Tab reaches it and Enter follows it
consumers:
  - UiLinkChip
  - demo/examples/ExternalLinkExample.vue
static_twin: none
alternatives_rejected:
  - { option: a hand-written anchor with a new-tab target, reason: "each copy has to remember the rel, the warning and the scheme check" }
sources:
  - https://www.w3.org/WAI/WCAG22/Techniques/general/G201
---

Use it for every link that leaves the app, with a text that names the destination. Do not use it for routes inside the
app, which stay in the same tab.
