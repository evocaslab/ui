---
component: UiPasskeyReason
status: stable
since: "0.54.0"
why: >-
  The passkey buttons have their own handler and are not submit buttons, so an app whose key step is a form submit could
  not use them and hid the option; this gives it only the reason and status line.
requirements:
  - id: R1
    text: When passkeys cannot work it writes why as a status line and hands the slot `blocked` and the id that describes the app's control.
    test: tests/passkeyReason.test.ts
  - id: R2
    text: When they work there is no reason line or description, and `status` still shows.
    test: tests/passkeyReason.test.ts
  - id: R3
    text: Adds no button or handler, so the parent form's submit runs the ceremony.
    test: tests/passkeyReason.test.ts
a11y:
  pattern: Status line linked to the app's control with aria-describedby
  keyboard: None of its own; the app's control and form keep theirs
consumers:
  - demo/examples/CredentialsExample.vue
static_twin: none
alternatives_rejected:
  - { option: use the passkey buttons as they are, reason: "they are type=button with their own handler, so Enter in the parent form could not run the ceremony" }
sources: []
---

Use it when the app keeps its own control, such as the submit button of a `UiAuthCard` form or a Vuetify button.
Disable that control with `blocked` and point `aria-describedby` at `describedBy`.

For a plain button use `UiPasskeySignInButton` or `UiPasskeyEnrolButton`, which already include this line.
