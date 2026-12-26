---
component: UiLogoLoader
status: stable
since: "0.56.0"
why: >-
  A loading animation built around the app's own logo, which stands still for people who ask for reduced motion and
  still says it is loading.
requirements:
  - id: R1
    text: It is a status with a text label, and the slotted logo is hidden from assistive tech
    test: tests/skeleton.test.ts
  - id: R2
    text: The size prop sets the logo box
    test: tests/skeleton.test.ts
  - id: R3
    text: The animation stops under reduced motion
    test: tests/skeleton.test.ts
a11y:
  pattern: Status with a text label; logo and ring are decorative
  keyboard: Not focusable
consumers:
  - UiBrand
  - demo/examples/LogoLoaderExample.vue
static_twin: none
alternatives_rejected: []
sources: []
---

Use it when a whole screen or a large area is first loading and the logo makes the wait recognisable. For a list use the
list skeletons, and for a region that is saving use UiBusyOverlay.
