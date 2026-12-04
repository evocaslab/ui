---
id: B-261204-about-panel-v2
status: todo
requested: 2026-12-03
request: R-2612031110-9ef1
area: components
priority: 6
size: m
outcome: an About panel with a brand header, two detail levels and a copyable diagnostic text
---

# Shell v2 slice 6: About panel v2

Slice 6 of [the design note](../design/app-shell-v2.md#build-slices) (HQ epic `B-261203-ui-app-shell-v2-nav-layouts`).

## Done when

- `UiAboutPanel` (used by the dialog and an optional `/about` page) shows the brand header (logo plays once under 5 s,
  still frame under reduced motion), tagline and mission, and the version rows.
- Two levels: `basic` for everyone (enough for a bug report) and `full` for staff.
- "Copy diagnostic info" copies the rows as text.

## Tests

Basic vs full rows; reduced motion; replay only when animated; copy text; axe; screenshot.
