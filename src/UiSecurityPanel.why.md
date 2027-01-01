---
component: UiSecurityPanel
status: stable
since: "0.65.0"
why: >-
  Two apps built the same account-security section (factors, devices, recovery codes) from parts the library already
  had, so the layout, empty states and event wiring live here once.
requirements:
  - id: R1
    text: Shows sign-in factors, signed-in devices and recovery codes as three cards in that order.
    test: tests/securityPanel.test.ts
  - id: R2
    text: The `factors`, `sessions` and `recovery` slots each replace their section's content.
    test: tests/securityPanel.test.ts
  - id: R3
    text: A section without data shows a sentence, not a blank card.
    test: tests/securityPanel.test.ts
  - id: R4
    text: Shows the second-factor banner above the cards only when required, and keeps the buttons in visual order.
    test: tests/securityPanel.test.ts
  - id: R5
    text: Passes on the events of its parts, and the current device has no Sign out button while others name their device.
    test: tests/securityPanel.test.ts
  - id: R6
    text: Shows how many recovery codes are unused without holding them, and offers Sign out all other devices when another device is listed.
    test: tests/securityPanel.test.ts
  - id: R7
    text: Each card can be left out, and the `before` and `after` slots hold the app's own blocks around the cards.
    test: tests/securityPanel.test.ts
  - id: R8
    text: With `confirm-codes-saved`, fresh codes can be put away and focus stays in the recovery card.
    test: tests/securityPanel.test.ts
a11y:
  pattern: Labelled section of titled cards; row buttons name their device or credential
  keyboard: Tab order follows the visual order
consumers:
  - demo/examples/SecurityPanelExample.vue
static_twin: none
alternatives_rejected:
  - { option: the panel fetching its own data, reason: "the API calls and checks belong to the app, so it takes props and emits events" }
sources: []
---

Use it as the security section of a settings page. Leave `recovery-codes` empty unless new codes are on screen, since
they are shown once.

If a page needs only one of the three parts, use `UiCredentialList` or `UiRecoveryCodes` directly. Replace a section
through its slot when the app has its own list there.
