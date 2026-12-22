---
component: UiPasskeyEnrolButton
status: stable
since: "0.28.0"
why: >-
  Adding a passkey fails on an insecure address, an old browser or the wrong host, and a button that silently vanishes
  or fails leaves the person stuck; the name field lets the list tell devices apart.
requirements:
  - id: R1
    text: With the name field it needs a name, emits `enrol` with it trimmed and clears the field; without the field it emits an empty name.
    test: tests/credentials.test.ts
  - id: R2
    text: When passkeys cannot work the button is disabled and the reason is written under it.
    test: tests/credentials.test.ts
  - id: R3
    text: Writes waiting or cancelled as a status line, and a detected problem wins over it.
    test: tests/credentials.test.ts
a11y:
  pattern: Form with a labelled name field, a button and a status line
  keyboard: Enter in the name field or Enter/Space on the button submits
consumers:
  - UiPasskeyEnrol
  - UiPasskeySignInButton
static_twin: none
alternatives_rejected:
  - { option: hiding the control when unsupported, reason: "the person is left wondering where the option went" }
  - { option: running the browser ceremony inside the component, reason: "the app owns the server challenge and verification" }
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/button/
---

Use it where a signed-in person adds a passkey. Listen for `enrol`, run the ceremony (`createPasskey` is exported for
the browser side) and set `status` while the browser prompt is open or after it was cancelled.

If your own form control must start the ceremony, use `UiPasskeyReason` instead, which adds no button.
