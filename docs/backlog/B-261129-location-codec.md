---
id: B-261129-location-codec
status: todo
requested: 2026-11-29
request: R-2611271219-ef21
area: components
size: s
priority: 12
outcome: one stored-location codec (page id plus sorted, allow-listed query) serves the start page, pins and saved-view links
---

# Location codec: generalise the start-page codec

Build step 1 of [docs/design/pins-and-saved-views.md](../design/pins-and-saved-views.md) (question 2).

Rename `encodeStartPage` / `decodeStartPage` (`src/shell/startPage.ts`) to `encodeLocation` / `decodeLocation` in a
module of their own, keep the start-page names as exported aliases (no breaking change), and export the new names.

## Done when

- `encodeLocation(id, query, keys)` and `decodeLocation(saved, keys)` are exported; the start-page names still work.
- Tests: equal state gives an equal string, unknown keys and non-scalar values are dropped, the aliases match.
- The new exports are in both lists of `demo/registry.ts`; CHANGELOG entry under Unreleased.
