---
component: UiPinnedLinks
status: stable
since: "0.61.0"
why: >-
  Pinned pages kept one click away need to be renamed, reordered and removed easily, and a pin the user can no longer
  open must not stay as a dead link or vanish silently.
requirements:
  - id: R1
    text: Shows the pins in order as links in a labelled nav and marks the current page.
    test: tests/pinnedLinks.test.ts
  - id: R2
    text: A pin's menu renames, moves and unpins it, and focus stays on a sensible control afterwards.
    test: tests/pinnedLinks.test.ts
  - id: R3
    text: A forbidden pin is hidden and a gone one greyed; gone pins are removed only when the user asks.
    test: tests/pinnedLinks.test.ts
  - id: R4
    text: Arrow keys, Home and End step between the links and Enter still opens the page.
    test: tests/pinnedLinks.test.ts
  - id: R5
    text: Collapsed, it is one button named by the current pin, and Escape closes the open menu first, then the list.
    test: tests/pinnedLinks.test.ts
  - id: R6
    text: As the menu's group it is a vertical list under a heading, absent with no pins, fed by usePinnedPages.
    test: tests/pinnedPages.test.ts
a11y:
  pattern: Navigation landmark of links with a disclosure menu per pin
  keyboard: Tab goes link, menu button, next link; arrows, Home and End move between links; Escape closes
consumers:
  - demo/examples/PinsExample.vue
static_twin: none
alternatives_rejected:
  - { option: dropping a pin the user cannot open, reason: "a role can come back, and the user should decide what is removed" }
sources:
  - docs/design/pins-and-saved-views.md
  - https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/
---

Use it in the top bar or the nav drawer with `usePins`, and `UiPinToggle` on the pages that can be pinned. Do not use it
for the app's own menu (`UiNav`).
