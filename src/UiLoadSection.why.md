---
component: UiLoadSection
status: stable
since: "0.21.0"
why: >-
  Sections of a page answer at different speeds and fail on their own. Each one shows its own placeholder, error with
  retry and content, and a fast load never flashes a spinner.
requirements:
  - id: R1
    text: Shows a busy, announced placeholder while pending.
    test: tests/loadPager.test.ts
  - id: R2
    text: Shows an error with Retry, which wins over pending.
    test: tests/loadPager.test.ts
  - id: R3
    text: Shows the content when loaded, with 44 px targets and reduced motion handled in the CSS.
    test: tests/loadPager.test.ts
a11y:
  pattern: aria-busy region with a polite status; an alert with a Retry button on error
  keyboard: Tab to Retry; Enter or Space activates it
consumers:
  - demo/examples/LoadPagerExample.vue
static_twin: none
alternatives_rejected: []
sources: []
---

Use it around one part of a page that has its own request. Pass pending only while the section has no data, so data on
screen stays during a refresh. For a list engine use UiListState instead.
