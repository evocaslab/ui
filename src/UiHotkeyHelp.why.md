---
component: UiHotkeyHelp
status: stable
since: "0.69.0"
why: >-
  Every screen with keys needs a list of them that opens from the keyboard, names its action and gives focus back;
  hand-written copies forget the focus move, the Escape key or the print rule, so one panel carries them.
requirements:
  - id: R1
    text: The panel is a named group with a heading and a list of keys and actions, and it passes axe
    test: tests/hotkeyHelp.test.ts
  - id: R2
    text: Focus moves to the Close button on opening and back to where it was on closing
    test: tests/hotkeyHelp.test.ts
  - id: R3
    text: Escape and the Close button hide it
    test: tests/hotkeyHelp.test.ts
a11y:
  pattern: A named group with a heading and a description list; focus moves in and back (a non-modal panel)
  keyboard: Escape or the Close button closes it
consumers:
  - UiSlideDeck
  - demo/examples/HotkeyHelpExample.vue
static_twin: none
alternatives_rejected:
  - { option: a modal dialog, reason: the keys are help for the screen behind it and the person keeps working there }
sources:
  - https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/
---

Use it to list the keys of one screen or widget, opened by the page's own key (conventionally ?). Do not use it for
long documentation; link to a help page instead.
