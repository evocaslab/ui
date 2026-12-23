---
component: UiOfflineBanner
status: stable
since: "0.56.0"
why: >-
  A person whose browser lost the network should be told, and screen reader users too, without each page listening for
  the online and offline events itself.
requirements:
  - id: R1
    text: It appears while the browser is offline and disappears when it is online again
    test: tests/shell.test.ts
  - id: R2
    text: Its status region is in the page even while online, so the change is announced
    test: tests/shell.test.ts
  - id: R3
    text: The online prop drives it instead of the browser's state
    test: tests/shell.test.ts
a11y:
  pattern: A WAI-ARIA status region
  keyboard: Nothing to focus; it has no controls of its own
consumers:
  - demo/examples/ErrorPagesExample.vue
static_twin: none
alternatives_rejected: []
sources:
  - https://www.w3.org/TR/wai-aria-1.2/#status
  - https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html
---

Use it once near the top of an app that needs the network. Do not use it as the whole content of a page that cannot load
(UiErrorPage with the kind offline) or for other kinds of notice (UiBanner).
