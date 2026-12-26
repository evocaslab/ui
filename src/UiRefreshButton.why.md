---
component: UiRefreshButton
status: stable
since: "0.13.0"
why: >-
  Refresh with an optional auto-refresh interval was one of the pieces apps had copied from each other. This one
  remembers the choice, pauses while loading or hidden and can say how old the data is.
requirements:
  - id: R1
    text: Emits refresh on click, is disabled while loading and has a labelled native select for the interval.
    test: tests/utilities.test.ts
  - id: R2
    text: Ticks at the chosen interval, remembers the choice, and skips a tick while busy or hidden.
    test: tests/utilities.test.ts
  - id: R3
    text: Says how long ago the data was updated.
    test: tests/utilities.test.ts
  - id: R4
    text: After a click it announces the update time politely, and not after later updates.
    test: tests/savedViewAutoRefresh.test.ts
a11y:
  pattern: Button and native select, with a polite status
  keyboard: Enter or Space refreshes; arrow keys change the interval
consumers:
  - demo/examples/ListViewsExample.vue
  - demo/examples/RefreshExample.vue
static_twin: none
alternatives_rejected: []
sources:
  - docs/changelog/2026-11-archive.md
---

Use it above data that can go stale while the page is open. Do not add it to data that already updates by push.
