---
component: UiTotpSetup
status: stable
since: "0.19.0"
why: >-
  Setting up an authenticator app needs a QR code, the secret for typing by hand and a code check; an app had its own
  card for it, and server SVG must be shown without putting it into the page as HTML.
requirements:
  - id: R1
    text: Shows the QR as an image with alt text and the secret as text.
    test: tests/totp.test.ts
  - id: R2
    text: Submits only a six-digit code and passes it through `v-model:code`.
    test: tests/totp.test.ts
  - id: R3
    text: While busy the form is marked busy and cannot be submitted, and an error is shown as text.
    test: tests/totp.test.ts
  - id: R4
    text: With `bare` it is a plain `div` with no form and no button, so a host form can submit it, and the code still reaches `v-model:code`.
    test: tests/totp.test.ts
a11y:
  pattern: Form with a described image, a copy button and a labelled code field
  keyboard: Enter in the code field confirms; Tab reaches the copy button
consumers: [a consumer app]
static_twin: none
alternatives_rejected:
  - { option: inserting the server SVG as HTML, reason: "an image never runs scripts" }
sources: []
---

Use it for the enrolment step of an authenticator app, inside the app's own card or page. The page makes the call on
`submit` and sets `busy` and `error`.

Do not use it to ask for a code at sign-in or before a sensitive change, where no QR or secret may be shown.
