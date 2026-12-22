---
component: UiPasskeySignInButton
status: stable
since: "0.28.0"
why: >-
  A passkey sign-in cannot work everywhere (insecure address, old browser, wrong host), and the person should see why
  instead of losing the option; the button does the detection once for every app.
requirements:
  - id: R1
    text: Emits `sign-in` on a click when passkeys work.
    test: tests/credentials.test.ts
  - id: R2
    text: When they cannot work the button is disabled, emits nothing and is described by the written reason, which names the right address on a host mismatch.
    test: tests/credentials.test.ts
  - id: R3
    text: Writes waiting or cancelled as a status line, and a detected problem wins over it.
    test: tests/credentials.test.ts
a11y:
  pattern: Button described by a status line when blocked
  keyboard: Enter or Space activates
consumers:
  - UiPasskeyReason
  - UiStepUpDialog
static_twin: none
alternatives_rejected:
  - { option: hiding the control when unsupported, reason: "the person is left wondering where the option went" }
  - { option: running the browser ceremony inside the component, reason: "the app owns the server challenge and verification" }
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/button/
---

Use it on a sign-in page next to the other ways in. Run the ceremony on `sign-in` (`getPasskey` is exported) and set
`status` from its outcome.

It is a `type="button"`, so it does not submit a surrounding form; for that case use `UiPasskeyReason`.
