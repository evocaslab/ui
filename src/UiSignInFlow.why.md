---
component: UiSignInFlow
status: experimental
since: "0.67.0"
why: >-
  An app with a second factor needs the same steps in the same order (password, second step or first enrolment, recovery
  codes); the library had the pieces, and each app wired the order, the focus and the expiry by itself.
requirements:
  - id: R1
    text: Goes from the password to the second step, enrolment or the end as the app's answer says.
    test: tests/signInFlow.test.ts
  - id: R2
    text: Shows recovery codes before it reports the sign-in as done.
    test: tests/signInFlow.test.ts
  - id: R3
    text: Starts over with a note when the app says the unfinished sign-in has expired.
    test: tests/signInFlow.test.ts
  - id: R4
    text: A cancelled passkey prompt is not shown as an error.
    test: tests/signInFlow.test.ts
a11y:
  pattern: One form or card per step with a page heading, alerts for failures and statuses for notes
  keyboard: The first field or the heading takes focus on each step; Enter or Ctrl+Enter submits
consumers:
  - demo/examples/SignInFlowExample.vue
static_twin: none
alternatives_rejected:
  - { option: one component per route, reason: "the pending token would have to travel in the address or a shared store" }
  - { option: fetching inside the library, reason: "paths, tokens and error codes belong to the app" }
sources: []
---

Use it as the content of the app's sign-in route. The app implements `SignInApi`, turns errors into sentences and, after
`done`, goes where the person wanted to go (accepting only its own paths).

Do not use it for sign-up or password reset, which are other flows.
