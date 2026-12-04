---
id: B-261204-shell-v2-demo-and-release
status: todo
requested: 2026-12-03
request: R-2612031110-9ef1
area: components
priority: 4
size: m
outcome: the demo shows every shell mode, side and band, with screenshots at four widths, and the release is cut
depends_on:
  - B-261204-shell-bands-and-side
  - B-261204-shell-menu-modes-and-prefs
  - B-261204-nav-icons-nesting-rollup
  - B-261204-nav-roving-focus-and-skip-links
  - B-261204-user-panel-v2
  - B-261204-about-panel-v2
  - B-261204-problem-report
---

# Shell v2 slice 8: demo, screenshot matrix, release

Slice 8 of [the design note](../design/app-shell-v2.md#build-slices) (HQ epic `B-261203-ui-app-shell-v2-nav-layouts`).
After this, file the adoption items in HQ (`area: review`): HQ web, the client app, one per other app on v1.

## Done when

- The demo's shell page shows every mode, side and band with a switcher.
- The visual suite has the matrix at 320/390/768/1280 px, light and dark.
- CHANGELOG has the Migration line and the release is cut (`just release <version>`).

## Tests

The visual and worst-case specs at 320/390/768/1280.
