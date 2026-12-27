---
component: UiPinToggle
status: stable
since: "0.61.0"
why: >-
  Pages and saved views that a person keeps one click away need the same pin button everywhere, one that says why it
  cannot pin when the pins are full.
requirements:
  - id: R1
    text: It is a native pressed toggle button that emits toggle and passes the accessibility check
    test: tests/pins.test.ts
  - id: R2
    text: When the pins are full it stays focusable, does nothing and says why
    test: tests/pins.test.ts
  - id: R3
    text: A pinned one can still be unpinned when full, and it is marked busy while saving
    test: tests/pins.test.ts
a11y:
  pattern: A toggle button with aria-pressed, and aria-disabled with a tooltip when it cannot act
  keyboard: Tab reaches it, Enter or Space pins or unpins
consumers:
  - UiSavedViewsMenu
static_twin: none
alternatives_rejected:
  - { option: the disabled attribute when full, reason: "a disabled button gets no focus or hover, so its reason could never be read" }
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/button/
---

Use it next to a page title or a saved view, together with usePins, which holds the list and saves it. It only shows the
state; do not use it for a favourite or rating that is not a shortcut.
