---
id: B-261205-stale-tab-notice
status: todo
requested: 2026-11-29
request: R-2611291651-18d4
area: components
priority: 2
size: s
outcome: a `UiStaleTabNotice` that tells a user the open tab's data is older than the server's and offers a refresh
---

# UiStaleTabNotice

From [assortment-gaps](../assortment-gaps.md): two apps build a snackbar "this tab is out of date, refresh".

## Done when

- `UiStaleTabNotice` takes `stale: boolean`, shows a polite status message (`role="status"`) with a refresh button,
  emits `refresh` and `dismiss`; text overridable by props; it never fetches.
- Hidden when `stale` is false; the dismissed state returns when `stale` flips off and on again.
- Catalog entry and example (`just demo-docs`), CHANGELOG entry, export in `src/index.ts` and `demo/registry.ts`.

## Tests

Hidden/shown by `stale`; emits `refresh` and `dismiss`; re-shows after a new stale cycle; keyboard (Tab reaches the
button, Enter activates); axe; forced colours; reduced motion.
