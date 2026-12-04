---
id: B-261204-shell-menu-modes-and-prefs
status: todo
requested: 2026-12-03
request: R-2612031110-9ef1
area: components
priority: 8
size: m
outcome: the menu has four remembered modes (full, compact, hover, hidden) with a mode chooser
---

# Shell v2 slice 2: menu modes and preferences store

Slice 2 of [the design note](../design/app-shell-v2.md#build-slices) (HQ epic `B-261203-ui-app-shell-v2-nav-layouts`).

## Done when

- The four modes work on desktop; `expanded` and `rail` stay as aliases for one minor version.
- `hover` widens the rail over the page on hover or keyboard focus, with a pin that switches to `full`.
- The foot has the mode chooser (replaces the collapse row); `[` switches between the last two modes.
- `ShellPrefsStore` and `browserShellPrefsStore` remember mode and side and read the v1 storage key once.

## Tests

Each mode's layout; hover delays and pin; keyboard focus opens the overlay; v1 key migration; async store with a stale
version; persistence over a reload (e2e).
