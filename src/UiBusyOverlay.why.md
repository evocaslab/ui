---
component: UiBusyOverlay
status: stable
since: "0.56.0"
why: >-
  Covers one region while it works, such as saving or a long request, so nobody clicks or types into it again and
  everyone is told what is going on.
requirements:
  - id: R1
    text: While busy the content is inert and the region is marked aria-busy
    test: tests/dashboardParts.test.ts
  - id: R2
    text: While busy a visible message with a status role says what is happening
    test: tests/dashboardParts.test.ts
  - id: R3
    text: Without a label the message is the shell's working text
    test: tests/dashboardParts.test.ts
  - id: R4
    text: The cover goes away when the work ends
    test: tests/consumers.test.ts
a11y:
  pattern: Busy region with inert content and a status message
  keyboard: Content under the cover cannot take focus
consumers:
  - demo/examples/BusyExample.vue
  - demo/examples/DashboardPartsExample.vue
static_twin: none
alternatives_rejected: []
sources: []
---

Use it around one region that is working. Do not use it to block the whole page, and use a skeleton or UiLogoLoader
while content is first loading.
