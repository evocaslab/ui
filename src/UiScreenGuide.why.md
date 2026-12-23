---
component: UiScreenGuide
status: stable
since: "0.56.0"
why: >-
  A newcomer needs a few steps on the screen itself, and someone who knows them has to be able to put them away and get
  them back.
requirements:
  - id: R1
    text: Shows the title, numbered steps and an optional help link in a region named by the title.
    test: tests/screenGuide.test.ts
  - id: R2
    text: Hiding is remembered per screen, and a Show the guide button brings it back.
    test: tests/screenGuide.test.ts
  - id: R3
    text: Focus moves to the show button on hide and to the guide on show.
    test: tests/screenGuide.test.ts
  - id: R4
    text: Renders on the server without reading storage and hydrates without a mismatch.
    test: tests/screenGuide.test.ts
  - id: R5
    text: Blocked or unknown storage values leave the guide shown and never throw.
    test: tests/screenGuide.test.ts
a11y:
  pattern: Labelled region with a hide button named after the guide
  keyboard: Tab to the buttons and link; Enter or Space hides or shows
consumers:
  - demo/examples/ScreenGuideExample.vue
static_twin: none
alternatives_rejected:
  - { option: reading the stored choice during setup, reason: "a server-rendered page would then mismatch on hydration" }
sources: []
---

Use it for a short how-to of one screen, a few steps at most, with a link to longer help. Do not use it for warnings the
user must not hide.
