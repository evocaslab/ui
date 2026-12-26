---
component: UiCredentialList
status: stable
since: "0.28.0"
why: >-
  People must see, rename and remove their passkeys and other sign-in methods without locking themselves out; the list
  was taken from an app's own account page so that every app gets the same last-way-in rule.
requirements:
  - id: R1
    text: Lists each passkey with its name, when it was added and last used (or never), and emits `remove` with its id.
    test: tests/credentials.test.ts
  - id: R2
    text: Renames inline, emits the trimmed name and returns focus to Rename after saving; Esc cancels, and an empty name is not saved.
    test: tests/credentials.test.ts
  - id: R3
    text: Disables removing the last way in and links the button to a written reason; one passkey with another way in gets a hint to add a second.
    test: tests/credentials.test.ts
  - id: R4
    text: Shows other methods with Set up or Remove under the same last-way-in rule, which `wayIn false` leaves out.
    test: tests/credentials.test.ts
  - id: R5
    text: Shows an empty sentence and an error alert, and disables the buttons while busy.
    test: tests/credentials.test.ts
a11y:
  pattern: Labelled section with lists of rows; each button names its row; the blocking reason is linked with aria-describedby
  keyboard: Tab moves over the buttons; Enter saves a rename, Esc cancels it
consumers:
  - UiSecurityPanel
static_twin: none
alternatives_rejected:
  - { option: only greying out the last Remove button, reason: "the person cannot tell why, so the reason is written next to it" }
  - { option: the component calling the API, reason: "the app does the work and must re-check on the server" }
sources: []
---

Use it on an account page for the person's own sign-in methods. It only emits events, so ask first (with `useConfirm`)
before a removal and check the rule again on the server.

Pass `other-methods` honestly (a password, single sign-on), because it decides whether the last passkey may go. For the
whole security section of a settings page use `UiSecurityPanel`, which contains this list.
