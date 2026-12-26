---
component: UiPasskeyEnrol
status: experimental
since: "0.67.0"
why: >-
  The enrol button only asks for a name; the options call, the browser ceremony, the register call and the cancelled
  state were the same code in every page that adds a passkey.
requirements:
  - id: R1
    text: Runs the ceremony with the app's options and registers the credential with its name.
    test: tests/signInFlow.test.ts
  - id: R2
    text: Shows a failure as an alert and allows another try.
    test: tests/signInFlow.test.ts
a11y:
  pattern: Form with a labelled name field, an alert for failures and a status while waiting
  keyboard: Enter in the name field starts the ceremony
consumers:
  - demo/examples/SignInFlowExample.vue
static_twin: none
alternatives_rejected:
  - { option: calls inside UiPasskeyEnrolButton, reason: "the button stays presentational" }
sources: []
---

Use it where a person adds a passkey or a security key.
