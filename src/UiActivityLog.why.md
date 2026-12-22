---
component: UiActivityLog
status: stable
since: "0.62.0"
why: >-
  An app has to show what it is doing. The log keeps its messages newest first, with the level, time and source, so a
  person can read an error later and copy it into a bug report.
requirements:
  - id: R1
    text: Lists the entries newest first by time and shows each level as a word with a decorative icon.
    test: tests/activityComponents.test.ts
  - id: R2
    text: Filters by level through a radio group with counts, and copies the filtered entries as text.
    test: tests/activityComponents.test.ts
  - id: R3
    text: Offers Dismiss on an open error, Dismiss all errors only while one is open, and Clear only when clearable.
    test: tests/activityComponents.test.ts
  - id: R4
    text: Is a named region and not a live region.
    test: tests/activityComponents.test.ts
a11y:
  pattern: Named region with a radio group filter, an ordered list and native details disclosures
  keyboard: Arrow keys move between levels; Enter or Space activates the buttons and opens Details
consumers:
  - UiStatusBar
static_twin: none
alternatives_rejected: []
sources: []
---

Use it for the messages an app collects about its own work, next to a status bar that announces new ones. Do not rely
on it to announce anything, and do not use it for the audit trail of who changed which item.
