---
component: UiThemePanel
status: stable
since: "0.66.0"
why: >-
  Users want more than light or dark (per-scheme named presets, an accent, their own background and foreground colours,
  and strong contrast), and a free colour choice must never leave the page unreadable.
requirements:
  - id: R1
    text: Starts on the app's brand default, writes the choice to the page and remembers it for the next mount, migrating v1 values to v2.
    test: tests/themePanel.test.ts
  - id: R2
    text: Exposes separate Light and Dark theme sections, follows the system live in system mode, and supports default/strong/system contrast.
    test: tests/themePanel.test.ts
  - id: R3
    text: A custom accent, background or foreground that fails AA (or AAA 7:1 in strong contrast) is not applied; the panel says why and can offer a passing colour.
    test: tests/themePanel.test.ts
  - id: R4
    text: Reset returns to the brand default, forgets the stored choice and emits reset.
    test: tests/themePanel.test.ts
  - id: R5
    text: Every preset and swatch has a visible name, every control stays in the tab order, and an optional preview slot is offered.
    test: tests/themePanel.test.ts
  - id: R6
    text: Both the inline head script and the CSP-safe packaged static/theme-init.js paint the remembered choice before the app starts, with async storage sync.
    test: tests/themePanelInitScript.test.ts
  - id: R7
    text: Speaks English, Ukrainian and Russian and takes single text overrides.
    test: tests/themePanel.test.ts
  - id: R8
    text: That file script (also exported as theme-panel-init.js) paints the remembered choice under a strict CSP and keeps following the system and other windows
    test: tests/themePanelExtension.test.ts
  - id: R9
    text: Without the panel, watchStoredPanelValue keeps the page on the choice, the system scheme and other windows' changes
    test: tests/themePanelExtension.test.ts
  - id: R10
    text: With extensionStorage the choice is also kept in the extension's storage, read from it and followed; Reset forgets it
    test: tests/themePanelExtension.test.ts
  - id: R11
    text: With exportable the theme is exported as JSON that imports back
    test: tests/themePanelExtension.test.ts
  - id: R12
    text: With compact only mode and contrast are open; both schemes (the one in use first), custom colours and the preview are closed sections that name the current choice
    test: tests/themePanel.test.ts
  - id: R13
    text: The panel sits on its container's ground and in its text colour unless it is given a ground
    test: tests/themePanel.test.ts
  - id: R14
    text: With collapsible the whole panel is one closed row that names the mode and the preset in use, and it stays as it was left in this tab
    test: tests/themePanel.test.ts
  - id: R15
    text: In the short forms Reset stands at the end only while something differs from the default, and leaves the focus on the panel's first control
    test: tests/themePanel.test.ts
a11y:
  pattern: Named region of native radio groups, per-scheme sections and colour inputs with a polite warning
  keyboard: Tab reaches each radio group once, arrows choose; Tab moves between the other controls
consumers:
  - demo/examples/ThemePanelExample.vue
  - demo/examples/ThemePanelCompactExample.vue
  - demo/examples/ThemePanelCollapsibleExample.vue
static_twin: none
alternatives_rejected:
  - { option: applying any custom colour as typed, reason: "text could become unreadable, so it is applied only when it reads at WCAG AA (or AAA in strong contrast)" }
  - { option: a modal for the compact form, reason: "the panel usually sits in a settings dialog already, and a dialog over a dialog hides the page being coloured" }
  - { option: making the one closed row a part of compact, reason: "a settings tab that holds nothing else would open on one closed row" }
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/radio/
---

Use it on a settings page when the app lets users personalise colours for Light and Dark schemes and contrast. If light, dark or system is all that is needed,
use `UiThemeSwitch`. In a settings dialog or a narrow side panel pass `compact`; where the panel is one of several sections add `collapsible`.

Add `themePanelInitScript` or `@evocaslab/ui/static/theme-init.js` to the page head to avoid a flash of the default colours.
