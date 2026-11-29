---
id: B-261129-saved-view-filters
status: todo
requested: 2026-11-29
request: R-2611271219-ef21
area: components
size: m
priority: 9
outcome: users choose which filters the list toolbar shows, and a saved view keeps that choice
---

# Visible filters per saved view

Build step 6 of [docs/design/pins-and-saved-views.md](../design/pins-and-saved-views.md) (question 5).

## Done when

- `SavedLayout.filters?: string[]` (shown filter keys, in order); absent means the definition's default set, so views
  saved before keep working.
- `UiListToolbar` has a "Filters" chooser like `UiColumnsMenu` (show, hide, reorder); a filter that holds a value is
  always shown.
- Saving a view stores the shown filters; applying it restores them.

## Test list

- hide and reorder filters; a filter with a value cannot be hidden; save and apply round-trip; an old view without
  `filters` shows the default set; keyboard and axe on the chooser.
