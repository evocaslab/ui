---
id: B-261129-view-pins
status: todo
requested: 2026-11-29
request: R-2611271219-ef21
area: components
size: s
priority: 10
depends_on: [B-261129-pins-store-and-toggle]
outcome: a pin keeps a page's filters and sort by pointing at a saved view, so the pin stays small and follows edits of the view
---

# View pins: `view:<list id>/<name>` and "Save as view and pin"

Build step 4 of [docs/design/pins-and-saved-views.md](../design/pins-and-saved-views.md) (question 2).

## Done when

- A pin location `view:<list id>/<view name>` opens the list with that saved view applied.
- `UiSavedViewsMenu` offers "Pin this view" for a saved view; on an unsaved, filtered list the pin toggle offers "Save
  as view and pin" instead of storing filters in the location.
- A view pin whose view was removed counts as `gone` for the pins bar.

## Test list

- encode and parse a view pin; applying it applies the view; a removed view is `gone`; axe on the new menu entries.
