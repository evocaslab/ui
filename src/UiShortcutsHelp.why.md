---
component: UiShortcutsHelp
status: stable
since: "0.56.0"
why: >-
  Keyboard shortcuts are useless when nobody can find them, and a hand-written list goes stale; this dialog lists what
  is really registered and lets users switch single-key shortcuts off.
requirements:
  - id: R1
    text: Lists the registered shortcuts by group as key caps, and hides those whose `when` is false.
    test: tests/shellExtras.test.ts
  - id: R2
    text: Says so when nothing is registered.
    test: tests/shellExtras.test.ts
  - id: R3
    text: Offers a switch that turns single-key shortcuts off (WCAG 2.1.4).
    test: tests/shortcutsSingleKeys.test.ts
a11y:
  pattern: WAI-ARIA APG modal dialog
  keyboard: Tab reaches the switch and Close, Escape closes
consumers: ["a consumer app"]
static_twin: none
alternatives_rejected:
  - { option: a hand-written list of shortcuts, reason: a second list to keep in step with what pages register }
sources:
  - docs/design/app-shell-v2.md
  - https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/
---

Use it with the shortcut registry and bind a key such as "?" or a menu row to open it. Shortcuts that are handled
outside the registry do not appear, so register them rather than describing them elsewhere.
