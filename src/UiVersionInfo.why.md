---
component: UiVersionInfo
status: stable
since: "0.56.0"
why: >-
  When something looks wrong, a user or developer has to see which build runs where: the loaded page, the server and the
  API can each be different.
requirements:
  - id: R1
    text: Shows page, server and API as separate rows with version and build.
    test: tests/shell.test.ts
  - id: R2
    text: Says in words whether the page matches the server, also for two builds of one version.
    test: tests/shell.test.ts
  - id: R3
    text: The API revision is never compared with the page.
    test: tests/shell.test.ts
  - id: R4
    text: A date-time shows with its zone name and age; a day or other text is shown unchanged.
    test: tests/versionDate.test.ts
a11y:
  pattern: Labelled section with a description list; a difference is text, not colour
  keyboard: No controls of its own
consumers:
  - UiAboutDialog
  - UiAboutPanel
  - UiUserMenu
static_twin: none
alternatives_rejected:
  - { option: comparing the API revision with the page, reason: "the API is a separate contract with its own numbering" }
sources: []
---

Use it in an About dialog or a diagnostics page. To tell the user that a newer build is available, use
`UiUpdatePrompt`.
