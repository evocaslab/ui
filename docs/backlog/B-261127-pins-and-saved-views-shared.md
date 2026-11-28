---
id: B-261127-pins-and-saved-views-shared
status: design
requested: 2026-11-27
request: R-2611271219-ef21
area: components
size: m
priority: 15
outcome: apps get one shared way to pin a page with its view state, drop pins they can no longer open, and keep named saved views (filters, sort, columns, visible filters) in a server store; decided in a design note, then built as components
---

# Shared pins and saved views: view state, pruning, server store

Maintainer (R-2611271219-ef21, translated): pinned pages in the top bar need better management, pins whose page is no
longer accessible (route gone, permission lost) should go away, a pin should keep the page's filters and sorts, and
named pre-saved filter and sort combinations ("saved views") are wanted, "needed in the shared UI library too".

## What exists

- The list engine already has saved views: `src/lists/savedViews.ts` (`useSavedViews`, a pluggable `SavedViewsStore`,
  `browserSavedViewsStore` on localStorage), `src/UiSavedViewsMenu.vue`, per-layout options kept in a view (commit
  `a5a91e8`), nine date presets and `listPrefs.ts`. Leftovers (pins, row height, group in a view) are in
  [B-261126-list-engine-leftovers](B-261126-list-engine-leftovers.md).
- Pins are not in the library: a client app has its own location pin and quick-links components,
  a server-side list per user with an allow-listed query (items in that app's own backlog).

## Design questions (answer in `docs/design/pins-and-saved-views.md`)

1. **Pin component**: a `UiLocationPin` button and a `UiPinnedLinks` bar (chips with label, icon, menu: rename, move,
   unpin), store-agnostic like `SavedViewsStore` (the app passes a `PinsStore`). Which parts of the client app's
   pin and quick-links components move here.
2. **Pin with view state**: a pin stores the location with its query; the app supplies a filter (`pinnableQuery(route,
   query)`) that keeps only safe keys, so a raw query is possible where an app allows it. Or a pin points at a saved
   view (`view:<id>`), so the full state lives in the saved view and the pin stays small. Recommend one; default:
   both, a saved view pin preferred for filter-heavy pages.
3. **Pruning**: the app passes `isAccessible(location) -> 'ok' | 'gone' | 'forbidden'` (route resolves, permission
   check); the bar hides inaccessible pins at once and offers "remove" (or removes them on the next save), never
   silently drops a pin the user may get back. Same rule for a saved view whose list or fields are gone.
4. **Server store contract**: an async `SavedViewsStore` and `PinsStore` shape (list, put, delete, default, a version
   for stale writes) that the client app and HQ web implement over their own API; the browser store stays the fallback.
5. **Visible filters per view** ("custom subviews"): a saved view also keeps which filters and sorts the toolbar shows,
   so a user can trim a page to the filters they use.

## Done when

- The design note answers the five questions with a recommendation each and links the client app's items (kept in its own repo); build
  steps are filed as their own items (`area: components`).
- A `maintainer-question` is filed in HQ only for a choice the note cannot default.

## Links

- The client app: its saved-views, view-filters and quick-links items (server store, per-user, per-page), in its own
  repo.
- [B-261126-list-engine-leftovers](B-261126-list-engine-leftovers.md): "saved views store pins" is this item's
  question 5 area; take it with the build step.

## Not in scope

Building the components (separate items after the design); the client app's own storage and migrations.
