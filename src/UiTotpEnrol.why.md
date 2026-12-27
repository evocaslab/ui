---
component: UiTotpEnrol
status: experimental
since: "0.67.0"
why: >-
  The setup card shows a secret it is given; fetching it, retrying and confirming the code were written again by every
  page that enrols an authenticator app.
requirements:
  - id: R1
    text: Fetches the secret when it appears and offers Try again when that fails.
    test: tests/signInFlow.test.ts
  - id: R2
    text: Confirms the typed code and reports enrolled.
    test: tests/signInFlow.test.ts
a11y:
  pattern: Form with a described image and a labelled code field; status while loading, alert on failure
  keyboard: Enter in the code field confirms; Tab reaches Try again
consumers:
  - demo/examples/SignInFlowExample.vue
static_twin: none
alternatives_rejected:
  - { option: drawing the QR code in the library, reason: "it would add a dependency; the app passes the SVG" }
sources: []
---

Use it in a security settings page or inside the sign-in flow.
