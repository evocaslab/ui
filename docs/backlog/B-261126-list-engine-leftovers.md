---
id: B-261126-list-engine-leftovers
status: later
requested: 2026-11-24
request: R-2611241643-6edf
area: components
size: m
priority: -5
outcome: the small gaps the list engine steps left are closed when an app hits them
---

# List engine: leftovers from the feature steps

Gaps the steps of `B-261124-list-engine-ux-features` (closed 2026-11-26) left on purpose. Each is small; take the one
an app hits first.

## Done when

- Saved views store pins, row height and `group`; collapsed groups are remembered.
- Virtual rows handle rows of very different heights without the scrollbar jumping.
- j/k skip the rows of a folded group and reach the board, map and calendar layouts; Shift+click selects a range from
  the row itself, not only the checkboxes.
- Inline edit in cards; group counts can come from the server's per-group totals.
- Each with a test; CHANGELOG entry.

## Not in scope

- The ARIA grid pattern: rows keep roving row focus because cells hold plain controls (decided in steps 4 and 5).
- The last query in the per-user store: the query stays in the URL (decided with `prefsStore`).

## Research 2026-11-26

Set to `later`: no app runs on `useList` yet (HQ web pins v0.35.0 and its adoption item
`B-261123-hq-web-adopt-list-engine` is still open). Take one gap back to `todo` when the first adopting app hits it.

## Update 2026-11-26

HQ web's Backlog page now runs on `useList` (ui v0.47.0, HQ branch `feat/backlog-on-use-list`; closes
`B-261123-hq-web-adopt-list-engine`). It kept three small engine gaps as page code (HQ
`docs/research/2026-11-26-backlog-page-on-list-engine.md`, "Update: on useList"): no remembered default per URL key
(group, size and view each have their own storage key, so the page builds a definition per screen and a read-only
`prefsStore`); no `live` marker on `ListSource` for SSE-pushed rows; `setView` writes the default view into the URL,
so the page leaves it out itself. Candidates for this item when a second app hits them.
