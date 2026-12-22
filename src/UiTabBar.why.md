---
component: UiTabBar
status: stable
since: "0.56.0"
why: >-
  The bottom tab bar of a phone app: a few destinations within reach of a thumb, with an optional raised action, safe
  from the home indicator.
requirements:
  - id: R1
    text: The items are links and only the active one is marked as the current page
    test: tests/tabBar.test.ts
  - id: R2
    text: A plain click emits navigate and a modified click is left to the browser
    test: tests/tabBar.test.ts
  - id: R3
    text: The raised action has its own name, sits between the items and emits action
    test: tests/tabBar.test.ts
  - id: R4
    text: Targets are at least 44 px and the bottom is padded for the safe area
    test: tests/tabBar.test.ts
  - id: R5
    text: Links and the action are in the tab order, in the order they are shown
    test: tests/tabBar.test.ts
a11y:
  pattern: Named navigation landmark of links with aria-current
  keyboard: Tab moves through the links and the action; Enter activates
consumers:
  - UiAppShell
  - demo/examples/TabBarExample.vue
static_twin: none
alternatives_rejected: []
sources: []
---

Use it for three to five main destinations on a phone, in the tabbar slot of UiAppShell. These are links, not ARIA
tabs: to switch views of one page use UiTabs.
