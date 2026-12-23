---
component: UiUserMenu
status: stable
since: "0.56.0"
why: >-
  The account menu of the app bar: who is signed in, access, preferences, help, versions, the update prompt and sign out
  in one panel with one order in every app.
requirements:
  - id: R1
    text: The button shows initials, says whether the panel is open and opens it
    test: tests/shellExtras.test.ts
  - id: R2
    text: Escape closes the panel and returns focus to the button; a click outside closes it
    test: tests/shellExtras.test.ts
  - id: R3
    text: An available update is said in words, not only by a dot
    test: tests/shellExtras.test.ts
  - id: R4
    text: A broken avatar image falls back to initials, and a new address is tried again
    test: tests/shellExtras.test.ts
  - id: R5
    text: The sections keep one order, from identity to sign out
    test: tests/shellExtras.test.ts
  - id: R6
    text: Permissions sit behind a disclosure with aria-expanded
    test: tests/shellExtras.test.ts
  - id: R7
    text: A Help row is shown only when the app handles its event
    test: tests/shellExtras.test.ts
a11y:
  pattern: Disclosure button with a labelled group panel, because it holds form controls
  keyboard: Enter or Space opens; Tab moves through the panel; Escape closes and returns focus
consumers:
  - UiAppShell
  - demo/examples/UserMenuExample.vue
static_twin: none
alternatives_rejected:
  - { option: an ARIA menu, reason: "the panel holds form controls, which a menu may not contain" }
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/
---

Use it once, in the user slot of UiAppShell or at the end of an app bar. App links go in its account slot. Do not use
it as a general dropdown for actions.
