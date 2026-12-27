---
component: UiCopyButton
status: stable
since: "0.62.0"
why: >-
  Tokens, URLs and ids are copied all the time; a bare icon gives no name and no result, so a screen reader user cannot
  tell what was copied or whether it worked.
requirements:
  - id: R1
    text: Is named "Copy <label>", copies the value and says "Copied" (or why not) in a polite status.
    test: tests/utilities.test.ts
  - id: R2
    text: Works on a static page without Vue (the static twin `ui-copy`).
    test: e2e/static-layer.spec.ts
  - id: R3
    text: Can show words next to the icon (part of the accessible name) and a visible failure text.
    test: tests/utilities.test.ts
  - id: R4
    text: Takes the value from a function called on click; a throw or rejection is a failed copy.
    test: tests/utilities.test.ts
a11y:
  pattern: Button with a polite live status; at least 44 px
  keyboard: Enter or Space activates
consumers:
  - UiTotpSetup
static_twin: ui-copy
alternatives_rejected:
  - { option: an icon with a title only, reason: no result message and a poor name for assistive technology }
  - { option: select the text and ask the user to press Ctrl+C, reason: fails on touch screens and for long tokens }
sources: ["docs/static-layer.md"]
---

Use it next to a value the user must paste elsewhere. Do not use it to copy large blocks: use a labelled "Copy
diagnostic info" action as in `UiAboutPanel`.

`text` is for places where the icon alone is not clear; `show-error` for places where a sighted user would otherwise
miss a failure. A `value` function is for a value that is costly or changes often. Keep an async one quick: some
browsers (Safari) refuse a clipboard write that starts long after the click, which shows as a failed copy. The static
twin has none of these three options.
