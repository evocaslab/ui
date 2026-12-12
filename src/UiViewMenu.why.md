---
component: UiViewMenu
status: stable
since: "0.56.0"
why: >-
  A flat toolbar read as one long line. The layout switch and the options of the current layout form their own two
  groups, on one line when wide and folded into one "View" menu when narrow.
requirements:
  - id: R1
    text: Keeps the groups open from 820 px and folds them into a closed View menu below that.
    test: tests/listToolbar.test.ts
  - id: R2
    text: Shows only the options the current layout supports.
    test: tests/listToolbar.test.ts
  - id: R3
    text: Choosing a layout writes it to the URL and remembers it when the definition uses the URL view.
    test: tests/listLayoutUrl.test.ts
a11y:
  pattern: Two named groups of toggle buttons and selects, in a native details disclosure when narrow
  keyboard: Tab or arrow keys inside a toolbar group; Enter or Space presses a button or opens the menu
consumers: ["a consumer app"]
static_twin: none
alternatives_rejected:
  - { option: keeping a consumer app's local patched toolbar, reason: the fix belongs in the shared parts }
sources:
  - docs/decisions/0002-list-engine-v2.md
---

Use it with a list definition that has more than one layout or layout options; UiListToolbar already includes it. For a
page without a list engine use UiLayoutToggle.
