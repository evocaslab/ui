---
component: UiNavDrawer
status: stable
since: "0.56.0"
why: >-
  Holds the menu of a page: always visible on a wide screen and an off-canvas panel on a phone, with the focus and
  inert handling a modal panel needs.
requirements:
  - id: R1
    text: Opening moves focus inside, and Escape closes and returns focus to the control that opened it
    test: tests/nav.test.ts
  - id: R2
    text: On a phone the rest of the page is inert while open and is given back on close
    test: tests/nav.test.ts
  - id: R3
    text: On a wide screen the page stays usable while the drawer is open
    test: tests/nav.test.ts
  - id: R4
    text: The scrim closes it
    test: tests/nav.test.ts
  - id: R5
    text: It stacks above a Vuetify app bar, panel over scrim
    test: tests/nav.test.ts
a11y:
  pattern: Off-canvas panel that makes the rest of the page inert on a phone
  keyboard: Tab stays in the panel on a phone; Escape closes
consumers:
  - UiAppShell
static_twin: none
alternatives_rejected: []
sources: []
---

Use it with UiNav in a page that has no full app frame. Inside a signed-in app prefer UiAppShell, which brings its own
drawer, top bar and a wider breakpoint.
