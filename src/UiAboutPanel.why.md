---
component: UiAboutPanel
status: stable
since: "0.65.0"
why: >-
  Every app answers "which version is this and how do I report a problem" the same way; support needs the version rows
  as plain text without asking the user to open developer tools.
requirements:
  - id: R1
    text: Shows the page, server and API versions and copies them as plain diagnostic text.
    test: tests/aboutPanel.test.ts
  - id: R2
    text: Lists what changed since the version the user last saw.
    test: tests/aboutPanel.test.ts
  - id: R3
    text: Works on a static page without Vue (the static twin `ui-about`).
    test: e2e/static-layer.spec.ts
  - id: R4
    text: Copies the problem report with secrets redacted, when the app has a report source.
    test: tests/aboutPanel.test.ts
  - id: R5
    text: Under reduced motion shows the logo's still frame and no replay button.
    test: tests/aboutPanel.test.ts
a11y:
  pattern: Content of a modal dialog or a page; status message for the copy result
  keyboard: Tab through the buttons, Enter or Space activates
consumers:
  - UiAboutDialog
static_twin: ui-about
alternatives_rejected:
  - { option: each app writes its own About page, reason: versions and the problem report drift between apps }
  - { option: a version string in the footer only, reason: "no build, server or API rows and nothing to copy" }
sources: ["docs/static-layer.md"]
---

Use it inside `UiAboutDialog` or on an `/about` page. Do not use it for settings or release notes beyond the last few
versions.
