---
component: UiThemeSwitch
status: stable
since: "0.64.0"
why: >-
  Users pick light, dark or system once and expect every app and page to honour it; a single cycling button hides the
  current choice and the system option.
requirements:
  - id: R1
    text: Shows all three choices and which one is current, as a menu or an inline group.
    test: tests/switchers.test.ts
  - id: R2
    text: Uses the same theme rules as the static `ui-theme-switch`, so a page and an app agree on the stored choice.
    test: tests/themeParity.test.ts
  - id: R3
    text: Works on a static page without Vue (the static twin).
    test: e2e/static-layer.spec.ts
  - id: R4
    text: Persists the choice through `useTheme`.
    test: tests/switchers.test.ts
  - id: R5
    text: Keeps 40 px targets (44 px on coarse pointers), a visible focus and reduced motion.
    test: tests/switchers.test.ts
a11y:
  pattern: WAI-ARIA APG menu button (menu) or radio group (segmented)
  keyboard: Arrows move, Space or Enter selects, Escape closes the menu
consumers:
  - UiUserMenu
static_twin: ui-theme-switch
alternatives_rejected:
  - { option: one cycling button, reason: the current state is invisible and the system choice is hidden }
  - { option: Vuetify v-btn-toggle, reason: Vuetify is an optional peer and static pages have no Vue }
sources: ["https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/", "docs/static-layer.md"]
---

Use it for the one theme choice of an app, with `useTheme`. Do not use it for accent colours or presets: that is
`UiThemePanel`.
