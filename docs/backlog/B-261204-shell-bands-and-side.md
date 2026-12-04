---
id: B-261204-shell-bands-and-side
status: todo
requested: 2026-12-03
request: R-2612031110-9ef1
area: components
priority: 8
size: m
outcome: the shell has a tablet band, a menu `side`, and a tab bar built from the nav definition
---

# Shell v2 slice 1: bands and side

Slice 1 of [the design note](../design/app-shell-v2.md#build-slices) (HQ epic `B-261203-ui-app-shell-v2-nav-layouts`).
Slices 1 to 3 can run in parallel.

## Done when

- The tablet band (600 to 1023 px) shows the icon rail with the hover overlay.
- `side="end"` mirrors the menu (logical properties); DOM order is unchanged.
- `bands` and the `breakpoint` alias work.
- `navTabs` builds the tab bar from items with `tabbar: true`.

## Tests

Band resolution at 599/600/1023/1024 px; `side="end"` DOM order; tab bar from the definition; screenshots at three
widths.
