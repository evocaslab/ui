---
component: UiCommandPalette
status: stable
since: "0.56.0"
why: >-
  Keyboard users need one searchable place to run any action or jump to any page without hunting through menus, fed by
  the same command list in every app.
requirements:
  - id: R1
    text: Is a combobox that filters while typing, moves with the arrows and announces the number of results.
    test: tests/shellExtras.test.ts
  - id: R2
    text: Closes first and then runs the chosen command.
    test: tests/shellExtras.test.ts
  - id: R3
    text: Puts focus in the search field once it has opened.
    test: tests/commandPalette.test.ts
  - id: R4
    text: Gives focus back to the opener once it closes.
    test: tests/commandPalette.test.ts
  - id: R5
    text: Shows group headings with an empty search, puts commands run last first under Recent and hides those whose `when` is false.
    test: tests/commandPalette.test.ts
a11y:
  pattern: WAI-ARIA APG combobox with listbox popup, inside a modal dialog
  keyboard: Arrows and Home or End move, Enter runs, Escape closes
consumers:
  - UiAppShell
  - demo/examples/CommandPaletteExample.vue
static_twin: none
alternatives_rejected: []
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/combobox/
  - https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/
---

Use it in an app with many pages or actions, opened by Ctrl or Cmd with K. It is a shortcut, not the only way: every
command must also be reachable from visible navigation or buttons.
