---
component: UiStaleTabNotice
status: stable
since: "0.65.0"
why: >-
  A tab left open can show data older than the server's; the person should be told and choose when to refresh.
requirements:
  - id: R1
    text: While stale it shows the message with Refresh and Dismiss, and the texts can be replaced
    test: tests/staleTabNotice.test.ts
  - id: R2
    text: Refresh and Dismiss emit refresh and dismiss, and the app does the reloading
    test: tests/staleTabNotice.test.ts
  - id: R3
    text: Dismiss hides it until stale goes false and true again
    test: tests/staleTabNotice.test.ts
  - id: R4
    text: Its status region stays in the page while the notice is hidden
    test: tests/staleTabNotice.test.ts
a11y:
  pattern: A WAI-ARIA status region with two native buttons
  keyboard: Tab reaches Refresh and Dismiss, Enter or Space presses them
consumers:
  - demo/examples/StaleTabNoticeExample.vue
static_twin: none
alternatives_rejected: []
sources:
  - https://www.w3.org/TR/wai-aria-1.2/#status
  - https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html
---

Use it when the app learns, from a version header or a push message, that what the tab shows is behind the server. Do not
use it for a new version of the page itself (UiUpdatePrompt) or an older server (UiServerOlderNotice).
