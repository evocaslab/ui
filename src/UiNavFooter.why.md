---
component: UiNavFooter
status: stable
since: "0.56.0"
why: >-
  The foot of the menu: the version with About and the control that collapses the menu or picks its mode, as two quiet
  rows that line up with the entries of UiNav.
requirements:
  - id: R1
    text: The version is one short line, with the build and date in the tooltip
    test: tests/appShell.test.ts
  - id: R2
    text: An available update shows a dot and is named on the About row
    test: tests/appShell.test.ts
  - id: R3
    text: The collapse control says which way it goes and can be hidden
    test: tests/appShell.test.ts
  - id: R4
    text: In the icon rail each control keeps an accessible name and a tooltip
    test: tests/appShell.test.ts
  - id: R5
    text: The rows have the height, padding and gap of the menu entries
    test: tests/appShell.test.ts
  - id: R6
    text: With a mode the second row is a disclosure of four radio buttons, and Escape closes it and returns focus
    test: tests/shellModes.test.ts
a11y:
  pattern: Buttons with accessible names; a disclosure with a radio group for the menu mode
  keyboard: Tab reaches each control; Escape closes the mode chooser
consumers:
  - UiAppShell
static_twin: none
alternatives_rejected:
  - { option: the full build stamp as menu text, reason: "it would wrap in a narrow menu, so it goes to the tooltip and the About dialog" }
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/
---

Use it in the foot of the menu panel, after UiNav, and open UiAboutDialog from its about event. UiAppShell already
places it. Turn the collapse control off when the top bar owns the toggle.
