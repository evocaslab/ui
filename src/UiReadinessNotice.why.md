---
component: UiReadinessNotice
status: stable
since: "0.56.0"
why: >-
  A sign-in method that is not set up should say why, in the app's own sentences, and not just be missing or fail.
requirements:
  - id: R1
    text: It renders nothing for an empty list of reasons
    test: tests/credentials.test.ts
  - id: R2
    text: Otherwise it is a status with a text title and one list item per reason
    test: tests/credentials.test.ts
a11y:
  pattern: A WAI-ARIA status with a title and a list
  keyboard: Nothing to focus; it has no controls
consumers:
  - demo/examples/CredentialsExample.vue
static_twin: none
alternatives_rejected: []
sources:
  - https://www.w3.org/TR/wai-aria-1.2/#status
---

Use it where passkeys, single sign-on or e-mail codes would be set up or used and are not ready, passing the readiness
codes already turned into sentences. Do not use it for errors of an attempt to sign in.
