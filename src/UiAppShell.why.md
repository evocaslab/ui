---
component: UiAppShell
status: stable
since: "0.56.0"
why: >-
  The frame of every signed-in screen: one top bar and one menu that work together on a phone, a tablet and a desktop,
  so an app does not build its own layout, drawer, skip links and focus handling.
requirements:
  - id: R1
    text: Skip to content and Skip to menu come first and focus main and the current menu entry
    test: tests/navRoving.test.ts
  - id: R2
    text: On a phone the menu is a drawer that takes focus, closes on Escape and returns focus to the menu button
    test: tests/appShell.test.ts
  - id: R3
    text: While the drawer is open the skip link, the bar and main are inert
    test: tests/appShell.test.ts
  - id: R4
    text: A tablet shows the hover icon rail whatever the saved mode, and a desktop shows the saved mode again
    test: tests/shellBands.test.ts
  - id: R5
    text: The chosen menu mode is remembered in the browser and restored after a reload
    test: tests/shellModes.test.ts
  - id: R6
    text: The hover rail widens after a short delay or at once for keyboard focus, and narrows again
    test: tests/shellModes.test.ts
  - id: R7
    text: A tab bar slot is shown below the breakpoint only and never on a bare shell
    test: tests/tabBar.test.ts
  - id: R8
    text: An embedded shell drops the page landmarks so the host page keeps its own
    test: tests/appShell.test.ts
  - id: R9
    text: A swipe towards its edge closes the open drawer, as Escape and the close button do; the wide rail ignores it
    test: tests/appShell.test.ts
a11y:
  pattern: Page landmarks with two skip links; the phone drawer makes the rest of the page inert
  keyboard: Skip links first; Escape closes the drawer or a revealed menu; the left bracket key switches the last two menu modes
consumers:
  - UiTabBar
  - UiUserMenu
  - demo/examples/AppShellExample.vue
static_twin: none
alternatives_rejected:
  - { option: the 768 px breakpoint of UiNavDrawer, reason: a rail and a full top bar side by side need more width than a page with a bare drawer }
sources:
  - https://www.w3.org/WAI/ARIA/apg/practices/landmark-regions/
---

Use it for the signed-in screens of an app, with UiNav in the menu slot and UiUserMenu in the user slot; use bare for a
signed-out screen. It does not announce route changes, so add RouteAnnouncer yourself.
