---
component: UiRecoveryCodes
status: stable
since: "0.13.0"
why: >-
  Recovery codes are shown once, and a person who does not save them can be locked out, so copying and downloading them
  must both be obvious and work.
requirements:
  - id: R1
    text: Lists the codes, copies them one per line and says "Copied" in a status.
    test: tests/utilities.test.ts
  - id: R2
    text: Downloads them as a file and emits `downloaded`.
    test: tests/utilities.test.ts
  - id: R3
    text: The downloaded text is the title, a blank line and one code per line.
    test: tests/utilities.test.ts
a11y:
  pattern: Labelled list of codes, two buttons and a polite status
  keyboard: Tab to a button, Enter or Space activates
consumers:
  - UiRecoveryCodesStep
  - UiSecurityPanel
  - demo/examples/RecoveryCodesExample.vue
static_twin: none
alternatives_rejected: []
sources: []
---

Use it right after the codes were generated, while they are still on screen. The codes stay selectable by hand if the
clipboard and the download both fail.

Do not use it to show codes again later: store only their hashes and offer to generate new ones. `UiSecurityPanel`
places it in the recovery section of a settings page.
