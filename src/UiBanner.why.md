---
component: UiBanner
status: stable
since: "0.56.0"
why: >-
  A notice that must stay on the page needs one place for its tone, announcement, action and dismissal, so that it is
  read out when it appears late and stays gone once the person dismissed it.
requirements:
  - id: R7
    text: Each tone draws its decorative icon, which `icon` swaps and `none` drops
    test: tests/banner.test.ts
  - id: R8
    text: With retry it has a button that emits retry
    test: tests/banner.test.ts
  - id: R1
    text: It shows the text, an optional title and the action slot
    test: tests/banner.test.ts
  - id: R2
    text: Info is a status and warning and error are alerts
    test: tests/banner.test.ts
  - id: R3
    text: The live region stays in the page while the banner is hidden, and the banner appears inside it
    test: tests/banner.test.ts
  - id: R4
    text: Only a dismissible banner has a Dismiss button, which hides it and emits dismiss
    test: tests/banner.test.ts
  - id: R5
    text: With persistKey the dismissal is remembered, a new key shows it again and a failing storage never throws
    test: tests/banner.test.ts
  - id: R6
    text: It is hidden from the expires moment on
    test: tests/banner.test.ts
a11y:
  pattern: A WAI-ARIA status region for info and an alert region for warning and error
  keyboard: Tab reaches the action and the Dismiss button, Enter or Space presses them
consumers:
  - UiSecondFactorBanner
  - demo/examples/BannerExample.vue
static_twin: none
alternatives_rejected:
  - { option: inserting the live region together with the banner, reason: "some screen readers skip a region inserted with its text" }
sources:
  - https://www.w3.org/TR/wai-aria-1.2/#status
  - https://www.w3.org/WAI/ARIA/apg/patterns/alert/
  - https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html
---

Use it for a notice that belongs on the page and may carry an action, such as planned maintenance. Do not use it to
confirm an action the person just took (that is a toast, UiToastHost) or for an error of one form field.
