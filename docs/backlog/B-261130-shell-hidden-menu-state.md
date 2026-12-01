---
id: B-261130-shell-hidden-menu-state
status: todo
requested: 2026-11-30
request: R-2611300041-e0c8
area: product
priority: 15
size: s
---

# `UiAppShell`: a fully hidden menu state

The maintainer decided (evocaslab/hq#253, evocaslab/ui#28): "Improve Shared UI and adopt." A client app has an
Alt+M mode that hides the side menu completely. The shell only has expanded and rail, so adopting the shell as it is
would lose that mode. Add the missing state to the shell, then the app adopts it (`B-261122-app-shell-adoption`).

- A third menu mode, `hidden`: no rail and no drawer. The content takes the full width, and a top-bar button brings
  the menu back.
- An optional keyboard shortcut (Alt+M by default, configurable or off) cycles expanded, rail and hidden. The mode is
  remembered through the same storage as the rail mode (`useRailMode`). A stored `hidden` value is honoured.
- In hidden mode, focus never lands in an invisible menu: the menu is `inert` or unmounted.

## Test list

1. Hidden mode renders no rail or drawer, and the content is full width.
2. The shortcut cycles the three modes, and it can be turned off.
3. The mode survives a reload (storage).
4. Tab order skips the hidden menu, and the restore button is focusable and named.
5. An axe check in each mode.

## Done when

- The tests above pass, the demo page shows the mode, `just demo-docs` ran, the visual baselines are regenerated, and
  the CHANGELOG has an Unreleased entry.
- The client app's waiting branch can keep its Alt+M behaviour on the shell (noted in `B-261122-app-shell-adoption`).
