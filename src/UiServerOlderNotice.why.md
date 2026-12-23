---
component: UiServerOlderNotice
status: stable
since: "0.56.0"
why: >-
  When the server speaks an older API than the page was written for, a missing feature looks like a bug of the page; the
  notice says that the server needs an update.
requirements:
  - id: R1
    text: It shows both revisions only when the server's is older; the same, newer or unknown shows nothing
    test: tests/totp.test.ts
  - id: R2
    text: It is a status region even while empty
    test: tests/totp.test.ts
a11y:
  pattern: A WAI-ARIA status region
  keyboard: Nothing to focus; it has no controls
consumers:
  - demo/examples/TotpExample.vue
static_twin: none
alternatives_rejected: []
sources:
  - https://www.w3.org/TR/wai-aria-1.2/#status
  - https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html
---

Use it when the server reports an API revision and can be deployed separately from the page. Do not use it when the page
is the older side (UiUpdatePrompt) or when only the data is out of date (UiStaleTabNotice).
