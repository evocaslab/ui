---
component: UiBrand
status: stable
since: "0.56.0"
why: >-
  The brand mark of an app in the header or the menu: its logo, name, tagline and environment, shown the same way in
  full and in the collapsed rail.
requirements:
  - id: R1
    text: The logo is decorative and the name and environment are text
    test: tests/shell.test.ts
  - id: R2
    text: Collapsed shows the logo while name and environment stay for assistive tech
    test: tests/shell.test.ts
  - id: R3
    text: A tagline follows the name and is kept for assistive tech when collapsed
    test: tests/shell.test.ts
  - id: R4
    text: While busy the logo is wrapped in the loader with a status label
    test: tests/shell.test.ts
  - id: R5
    text: Its texts come from the shell config
    test: tests/shell.test.ts
  - id: R6
    text: The name slot draws the name in the same place, hidden visually when collapsed
    test: tests/shell.test.ts
  - id: R7
    text: With the loader off, busy keeps the app's mark and only sets aria-busy
    test: tests/shell.test.ts
  - id: R8
    text: A wordmark shows the logo only, keeps the name as its text alternative and stays within a phone's width
    test: tests/shell.test.ts
  - id: R9
    text: Without a logo slot it draws the app's Brandforge mark or lockup, with its dark twin
    test: tests/brandforge.test.ts
  - id: R10
    text: A plain logo is logoSize, and a long tagline wraps on a phone
    test: e2e/brand.spec.ts
a11y:
  pattern: Text name beside a decorative logo; the environment is text, not only colour
  keyboard: Not focusable; wrap it in your own home link
consumers:
  - demo/examples/BrandExample.vue
static_twin: none
alternatives_rejected: []
sources: []
---

Use it in the brand slot of UiAppShell or in a header. It is not a link by itself, so wrap it in the link to the home
page when it should be one.
