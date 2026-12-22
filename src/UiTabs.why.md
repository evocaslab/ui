---
component: UiTabs
status: stable
since: "0.56.0"
why: >-
  Switches between views of one page with the WAI-ARIA tabs pattern and its keyboard handling, so an app does not
  rebuild the roles and the roving focus.
requirements:
  - id: R1
    text: Tabs and panels are linked by ARIA and only the selected tab is a tab stop
    test: tests/tabs.test.ts
  - id: R2
    text: Arrow keys (wrapping), Home and End move focus and select at once
    test: tests/tabs.test.ts
  - id: R3
    text: Only the selected panel renders its content
    test: tests/tabs.test.ts
  - id: R4
    text: With keep every panel keeps its content and the others are hidden
    test: tests/tabs.test.ts
  - id: R5
    text: Two tab lists on one page get distinct ids
    test: tests/tabs.test.ts
  - id: R6
    text: Other keys and arrows with a modifier are left alone
    test: tests/tabs.test.ts
  - id: R7
    text: With panels off no tabpanel is rendered and no tab points at one
    test: tests/tabs.test.ts
  - id: R8
    text: The selected tab's underline and icon follow the theme accent (--ui-primary), else Vuetify's primary
    test: tests/themePanelExtension.test.ts
a11y:
  pattern: WAI-ARIA tabs with automatic activation
  keyboard: Arrow keys, Home and End move and select; Tab leaves the list for the panel
consumers:
  - demo/examples/TabsExample.vue
static_twin: none
alternatives_rejected:
  - { option: tabs as navigation between pages, reason: a tab has no path or permission of its own }
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/tabs/
---

Use it to split one page into views, and useTabQuery to keep the choice in the address. Use keep when a panel holds
form input. Do not use it to move between pages: use UiNav or UiTabBar.
