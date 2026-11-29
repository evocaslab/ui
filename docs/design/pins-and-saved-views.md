# Shared pins and saved views

Design note for B-261127-pins-and-saved-views-shared (request R-2611271219-ef21), 2026-11-29. The
maintainer wants pinned pages in the top bar to be easier to manage, pins to a page the user can no longer open to go
away, pins to keep a page's filters and sorts, and named saved views, in the shared library.

## What exists

- **Saved views** are in the list engine: `useSavedViews` (`src/lists/savedViews.ts`) with a pluggable
  `SavedViewsStore` that may be async (`read`, `write`, `readDefault`, `writeDefault`, `ready`, `error`),
  `browserSavedViewsStore` on localStorage, `UiSavedViewsMenu`, saved filters (`kind: "filters"`), the layout and
  column widths in a view, and a default view. A view whose filters are gone already applies without them and shows a
  notice with "update view" (`dropped`, `updateDroppedView` in `useList`).
- **A stored location** codec exists for the start page: `encodeStartPage(id, query, allowedKeys)` and
  `decodeStartPage` (`src/shell/startPage.ts`): a page id plus sorted, allow-listed query keys, never a URL.
  `UiSetAsStartPage` and `UiStartPageSetting` build on it.
- **Pins are not in the library.** One client app keeps them itself: a per-user server list of stored locations
  (path plus an allow-listed, sorted query, capped at a few), a pin toggle button (pressed state, a "full" state with a
  reason in the tooltip, busy while saving) and a bar of link chips in the app shell. Its code stays in its own repo;
  only the generic shape is described here.

## 1. Pin components

**Recommendation:** three parts, all store-agnostic like `SavedViewsStore`.

- `usePins(store, options)`: the list of pins (`Ref<Pin[]>`), `isPinned(location)`, `toggle(location, label?)`,
  `rename`, `move(location, "earlier" | "later")`, `remove`, `max` with `canPinMore`, and `ready` / `error` exactly
  as `useSavedViews` has them (optimistic update, the old list back on a failed write).
- `UiPinToggle`: the button. `aria-pressed`, a name that says the action and the page ("Pin Orders: board"), a
  disabled "full" state whose reason is in the tooltip on a wrapper (a disabled button gets no hover), busy while the
  store writes. It only shows state and emits `toggle`; the page or `usePins` saves.
- `UiPinnedLinks`: the bar of chips for the top bar or the nav drawer. Each chip is a link (`href` from the app's
  `resolve(location)`), with a menu: rename, move earlier / later (focus follows, as in `UiSortChips` and
  `UiColumnsMenu`), unpin. A pin that cannot open shows as described in question 3.

What moves from the client app: the toggle's states and the bar's behaviour (the generic parts). What stays there: its
store (its API and the server's validation), its allow-list of query keys, and the labels of its pages.

## 2. A pin with view state

**Recommendation:** both forms, one string type.

- **A location pin** keeps the page and its allow-listed query, encoded with the start-page codec (generalised as
  `encodeLocation` / `decodeLocation`, the start-page names kept as aliases): `orders?view=board`. The app passes the
  keys a pin may keep per page (`pinnableKeys(pageId)`), so view keys (tab, layout) go in and ids, free text, cursors
  and paging do not. A raw query is never stored.
- **A view pin** points at a saved view: `view:<list id>/<view name>`. The full state (search, sort, filters, layout,
  columns) lives in the saved view, so the pin stays small and an edit of the view reaches every pin of it.
  Filter-heavy pages should offer this form ("Pin this view") once a view is saved; the toggle on an unsaved, filtered
  list offers "Save as view and pin" instead of storing filters in the location.

Equal state gives an equal string (sorted keys), so `isPinned` is a string compare, and two views of one page are two
pins.

## 3. Pruning pins that cannot open

**Recommendation:** never drop a pin silently; hide it and offer removal.

- The app passes `isAccessible(location) => "ok" | "gone" | "forbidden"` (sync, or async for a permission check): the
  route resolves to a page, the user's role may open it, and for a view pin the list and the view still exist.
- `UiPinnedLinks` hides a `forbidden` pin (a role can come back) and shows a `gone` pin greyed with "remove" in its
  menu, plus one notice "2 pins can no longer open" with "Remove them". Removal is the user's step; the store is not
  written until then. This is the same rule as a saved view whose filters are gone (`dropped`, "update view").
- A saved view whose list or fields are gone keeps that existing behaviour; a view pin to a removed view counts as
  `gone`.

## 4. Server store contract

**Recommendation:** keep the shape `SavedViewsStore` already has, add the same for pins, and add a version for stale
writes to both.

```ts
interface PinsStore {
  read: () => MaybePromise<Pin[]>;
  write: (pins: Pin[], version?: string) => MaybePromise<{ version?: string } | void>;
}
interface Pin {
  location: string; // encoded location or view:<list id>/<name>
  label?: string; // the user's own name; absent: the app's page label
}
```

- The whole list is written each time (it is short: the client app caps it at a few), so order, rename and removal
  need no separate calls.
- `version` is optional: a server that returns one gets it back on the next write and may refuse a stale write
  (another device changed the list); `usePins` then reads again and sets `error`. A store without versions works as
  today (last write wins).
- `SavedViewsStore.write` gets the same optional `version` argument and result, without breaking current stores.
- `browserPinsStore` on localStorage is the fallback and the demo's store, as `browserSavedViewsStore` is.
- The app implements the server store over its own API (the client app's per-user preferences, HQ web's own API);
  the library never calls a server itself.

## 5. Visible filters per view

**Recommendation:** a saved view keeps the toolbar's shown filters as part of its layout.

- `SavedLayout` gets an optional `filters?: string[]`: the filter keys the toolbar shows, in order. Absent (every view
  saved so far) means the definition's default set, so old views keep working.
- `UiListToolbar` gets a "Filters" chooser like the columns chooser (show, hide, reorder; a filter that holds a value
  is always shown, so a hidden filter can never filter rows unseen).
- Sorts need no list of their own: `UiSortChips` already adds and removes levels.

## Build steps

Filed as their own items (`area: components`):

1. `B-261129-location-codec` — `encodeLocation` / `decodeLocation` from the start-page codec, the start-page names
   kept as aliases.
2. `B-261129-pins-store-and-toggle` — `usePins`, `PinsStore`, `browserPinsStore`, `UiPinToggle`.
3. `B-261129-pinned-links-bar` — `UiPinnedLinks` with the menu, reorder and the `isAccessible` pruning notice.
4. `B-261129-view-pins` — `view:` pins and "Save as view and pin".
5. `B-261129-store-versions` — the optional `version` on `SavedViewsStore` and `PinsStore` writes.
6. `B-261129-saved-view-filters` — `SavedLayout.filters` and the toolbar's filters chooser.

No maintainer question: each recommendation is additive and easy to undo before a release that apps pin.
