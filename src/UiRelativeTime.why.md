---
component: UiRelativeTime
status: stable
since: "0.59.0"
why: >-
  People read "3 days ago" faster than a timestamp but still need the exact time, also on a touch screen and with a
  screen reader, where a native title alone does not reach them.
requirements:
  - id: R1
    text: It renders a focusable time element whose name has the relative and the exact time, and it ages while shown
    test: tests/utilities.test.ts
  - id: R2
    text: A tap or Enter opens the exact time, and a second tap, Escape or a tap outside closes it
    test: tests/utilities.test.ts
  - id: R3
    text: A tap on the time never reaches a clickable row around it
    test: tests/utilities.test.ts
  - id: R4
    text: A day-only value is that calendar day in every time zone and ages in whole days
    test: tests/utilities.test.ts
  - id: R6
    text: A date-time string without an offset is read as UTC, not as the viewer's local time
    test: tests/utilities.test.ts
  - id: R5
    text: An empty or invalid value renders nothing, or the empty text when one is given
    test: tests/utilities.test.ts
a11y:
  pattern: A time element with a toggletip (role tooltip) for the exact value
  keyboard: Tab reaches it, focus shows the exact time, Enter or Space pins it and Escape closes it
consumers:
  - UiToastHistory
static_twin: none
alternatives_rejected:
  - { option: only a native title for the exact time, reason: "it does not show on a tap or on keyboard focus" }
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/tooltip/
---

Use it for the time of an event, such as when something changed. Do not use it for a business date such as the date of a
report, which stays absolute.
