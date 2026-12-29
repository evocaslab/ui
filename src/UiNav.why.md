---
component: UiNav
status: stable
since: "0.56.0"
why: >-
  An app describes its menu once as a definition, and this draws it: the current entry from the route, entries hidden by
  permission, groups, child pages, counts and the icon rail, without tying the library to a router.
requirements:
  - id: R1
    text: Only the current entry carries aria-current="page", and a badge is read by its label
    test: tests/nav.test.ts
  - id: R2
    text: An entry the can callback refuses is not shown
    test: tests/nav.test.ts
  - id: R3
    text: A plain click emits navigate and a modified click is left to the browser
    test: tests/nav.test.ts
  - id: R4
    text: The menu is one Tab stop, the current entry or else the first, and Up, Down, Home and End move inside it
    test: tests/navRoving.test.ts
  - id: R5
    text: Right opens a closed entry and moves into it; Left goes back to the parent and closes it
    test: tests/navRoving.test.ts
  - id: R6
    text: Child entries open from a button with aria-expanded beside the link, with no ARIA menu or tree roles
    test: tests/navNesting.test.ts
  - id: R7
    text: A closed parent or group puts the full rolled-up count in its name, without a live region
    test: tests/navNesting.test.ts
  - id: R8
    text: The icon rail keeps every label for assistive tech and shows it as a tooltip
    test: tests/nav.test.ts
  - id: R9
    text: A menu can start with only the current page's group open; a remembered choice wins and no group folds by itself
    test: tests/navInitialOpen.test.ts
  - id: R10
    text: An SVG path icon of the definition is drawn with no slot filled, in the menu and the rail; an entry without one is a development warning
    test: tests/navIcons.test.ts
  - id: R11
    text: A group colour tints icons only, at 3:1 or better in light and dark
    test: tests/navIcons.test.ts
a11y:
  pattern: Navigation landmark of links with disclosure buttons for groups and child entries, roving focus
  keyboard: One Tab stop; Up, Down, Home, End, Right, Left and typed letters move; Enter follows the link
consumers:
  - UiNavDrawer
  - UiNavFooter
  - demo/examples/NavExample.vue
static_twin: none
alternatives_rejected:
  - { option: an ARIA menu for child entries, reason: "the parent link has to keep navigating, so its children are disclosure links" }
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/
---

Use it for the main menu of an app, in the menu slot of UiAppShell or inside UiNavDrawer. Do not use it to switch views
of one page (that is UiTabs) or for a menu of actions.
