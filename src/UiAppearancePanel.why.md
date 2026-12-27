---
component: UiAppearancePanel
status: experimental
since: "0.74.0"
why: >-
  People need font, font size, motion and right-click choices beside the theme, kept as one choice with the static
  pages, and apps need one place for their own display settings.
requirements:
  - id: R1
    text: Offers theme, contrast, font and font size, remembers them and paints them on the page
    test: tests/appearancePanel.test.ts
  - id: R2
    text: Keeps the Accessibility toggles and the app's own controls in a collapsed Advanced settings section
    test: tests/appearancePanel.test.ts
  - id: R3
    text: With context menus off, the app's context menu triggers leave the browser's menu alone
    test: tests/appearancePanel.test.ts
  - id: R4
    text: The inline head script and theme-init.js paint the stored choice before the app starts
    test: tests/appearancePanel.test.ts
a11y:
  pattern: UiThemePanel plus labelled native selects, a fieldset of checkboxes and a disclosure
  keyboard: Tab reaches each control; arrows choose in selects and radio groups; Enter or Space opens Advanced settings
consumers:
  - demo/examples/AppearancePanelExample.vue
static_twin: none
alternatives_rejected:
  - { option: a second stored appearance model, reason: "the static element and theme-init.js already read ui.appearance.v1" }
sources:
  - https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html
  - https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/
---

Use it on a settings page. Use `UiThemePanel` alone when only colours are personal. Call `watchStoredAppearance` at app
start, and put `appearanceInitScript` or `@evocaslab/ui/static/theme-init.js` in the page head.
