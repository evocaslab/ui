---
component: UiAuditLog
status: stable
since: "0.59.0"
why: >-
  Every app needs the same activity log of who did what to which item and when. It is built once on the list parts, and
  an app only supplies an adapter that fetches pages and names actions and item types.
requirements:
  - id: R1
    text: Shows the time in the given zone, the actor, the action and the item, as a link only when the adapter gives one.
    test: tests/auditLog.test.ts
  - id: R2
    text: Loads older entries by cursor and says when the end is reached; an answer to an older query is dropped.
    test: tests/auditLog.test.ts
  - id: R3
    text: Shows the loading, empty and error states, and Try again reloads.
    test: tests/auditLog.test.ts
  - id: R4
    text: Offers facet filters with counts as keyboard buttons, and a time range of days in the zone.
    test: tests/auditLog.test.ts
a11y:
  pattern: Labelled region with a table, disclosure rows and facet toggle buttons
  keyboard: Tab through search, filters and rows; Enter or Space opens details; j and k move between rows in the table
consumers:
  - demo/examples/AuditLogExample.vue
static_twin: none
alternatives_rejected: []
sources: []
---

Use it for a server-side record of actions that is paged by cursor and filtered by actor, action, item type and time.
Do not use it for the messages of the running app, which UiActivityLog holds.
