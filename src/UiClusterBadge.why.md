---
component: UiClusterBadge
status: stable
since: "0.65.0"
why: >-
  A map cluster has room for a number only, while a person using a screen reader or a pointer needs the whole sentence,
  in the plural form of their language.
requirements:
  - id: R1
    text: It shows only the number, capped at 99+, and the sentence is the name and the tooltip
    test: tests/contextActions.test.ts
  - id: R2
    text: The sentence uses the plural forms of the locale
    test: tests/contextActions.test.ts
  - id: R3
    text: It emits click, and a disabled badge does not
    test: tests/contextActions.test.ts
  - id: R4
    text: It is at least 44 px square and has a forced-colours rule
    test: tests/contextActions.test.ts
a11y:
  pattern: A native button whose name contains the visible number
  keyboard: Tab reaches it, Enter or Space clicks it
consumers:
  - demo/examples/ContextActionsExample.vue
static_twin: none
alternatives_rejected:
  - { option: a sentence inside the badge, reason: "it does not fit on a map point" }
sources:
  - https://www.w3.org/WAI/WCAG22/Understanding/label-in-name.html
---

Use it for a group of points on a map that opens or zooms on a click. Do not use it as a general counter next to a menu
entry or a tab.
