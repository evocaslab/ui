---
component: UiSlideDeck
status: stable
since: "0.69.0"
why: >-
  Onboarding, "what's new" and talk-style pages need slides that work by touch, mouse and keyboard and read correctly
  to a screen reader; one deck with the carousel roles and the swipe gestures built in saves each app from hand-writing
  a pager that only works for a finger.
requirements:
  - id: R1
    text: The deck is a carousel region whose slides are named "N of M" and the slide in view is announced politely
    test: tests/slideDeck.test.ts
  - id: R2
    text: Dots, the previous and next buttons and the keys (arrows, Space, Page Up and Down, Home, End, digits) move the deck
    test: tests/slideDeck.test.ts
  - id: R3
    text: A far or fast drag, a tap in the left or right third and a sideways wheel move it; a long press emits longpress
    test: tests/slideDeck.test.ts
  - id: R4
    text: Slides out of view are inert and the deck passes axe
    test: tests/slideDeck.test.ts
  - id: R5
    text: The drag follows the pointer, resists at the ends, and a short slow drag springs back
    test: tests/slideDeck.test.ts
  - id: R6
    text: L, [ and ] emit language and group, F toggles full screen, ? opens a key help and Escape closes it
    test: tests/slideDeck.test.ts
a11y:
  pattern: WAI-ARIA APG carousel (region with aria-roledescription, slide groups, polite live region)
  keyboard: Tab reaches the deck, arrows, Space, Page Up and Down, Home, End and 1 to 9 move; dots and buttons are real buttons
consumers:
  - UiHotkeyHelp
  - demo/examples/SlideDeckExample.vue
static_twin: none
alternatives_rejected:
  - { option: a third-party carousel library, reason: it brings its own styles and rarely the roles and the keys }
  - { option: gestures only, reason: a deck nobody can drive by keyboard or with a screen reader is not accessible }
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/carousel/
---

Use it for a short sequence read once, front to back: an onboarding tour, a "what's new" deck, a presentation. Do not use
it to hide content that people need to compare side by side, or for long lists (use a list or tabs).
