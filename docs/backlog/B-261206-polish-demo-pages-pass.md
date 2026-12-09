---
id: B-261206-polish-demo-pages-pass
status: todo
requested: 2026-12-06
area: product
priority: 4
size: m
---

# Demo pages: an alignment, spacing and icon pass at desktop and phone width

Left over from `B-261206-polish-layout-alignment` (its collapsible check landed: chevron and action sit on the
trigger's centre line; the cause was the demo's plain-button margin, now excluded for `.ui-collapsible__actions`).
Part of HQ `B-261130-shared-ui-polish-and-adopt`.

## Done when

- Every demo page is opened at 1280 and 360 px in light and dark; each misaligned control, uneven spacing or
  mismatched icon is fixed with a box check, or filed as its own item.
- The demo's plain-button rule (`demo/src/App.vue`) is checked for other library classes it should not touch; each
  one found joins its `:not(:where(…))` list.
