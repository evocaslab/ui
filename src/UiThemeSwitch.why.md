---
component: UiThemeSwitch
status: stable
since: "0.64.0"
why: >-
  Users pick light, dark or system once and expect every app and static page to honour it; a single cycling button hides
  the current choice and the system option, and a compact menu button avoids crowding app headers.
requirements:
  - id: R1
    text: Shows all three choices and which one is current, as a menu button by default or an inline radio group
    test: tests/switchers.test.ts
  - id: R2
    text: Uses the same theme rules as the static `ui-theme-switch`, so a page and an app agree on the stored choice
    test: tests/themeParity.test.ts
  - id: R3
    text: Works on a static page without Vue (the static twin)
    test: e2e/static-layer.spec.ts
  - id: R4
    text: Persists the choice through `useTheme`
    test: tests/switchers.test.ts
  - id: R5
    text: Keeps 40 px targets (44 px on coarse pointers), a visible focus and reduced motion
    test: tests/switchers.test.ts
a11y:
  pattern: WAI-ARIA APG menu button with menuitemradio items (`variant="menu"`, default) or native fieldset radio group (`variant="segmented"`)
  keyboard: Menu: ArrowDown/ArrowUp open and wrap through items, Home/End jump to ends, type-ahead jumps by first letter, Enter/Space selects, Escape/Tab/outside click close (Escape and select return focus); Segmented: native radio group arrows
consumers:
  - UiUserMenu
static_twin: ui-theme-switch
alternatives_rejected:
  - { option: one cycling button, reason: "the current state is invisible and the system choice is hidden" }
  - { option: Vuetify v-btn-toggle, reason: "Vuetify is an optional peer and static pages have no Vue" }
  - { option: segmented group as the default, reason: "three inline buttons crowd compact app bars; menu is the default with segmented opt-in" }
evidence:
  - "`src/UiThemeSwitch.vue` delegates to `src/theme/ChoiceControl.vue` with `variant` defaulting to `\"menu\"`, matching `practices/theme-switch.md`"
  - "`tests/themeParity.test.ts` checks that Vue and `src/static/ui.js` agree on `data-theme` and `color-scheme` for all stored values and OS settings"
  - "`tests/switchers.test.ts` verifies menu opening, arrow wrapping, Home/End, type-ahead, Escape/Tab/outside-click close, persistence via `useTheme`, and CSS target sizes"
reopen_when: apps need a fourth theme mode beyond light, dark and system, or a static page requires the menu button pattern instead of plain radios
sources: ["https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/", "docs/static-layer.md"]
---

Use it for the one theme choice of an app, with `useTheme`. Do not use it for accent colours or presets: that is
`UiThemePanel`.
