---
component: UiAboutDialog
status: stable
since: "0.56.0"
why: >-
  A user reporting a problem has to find which version of the page and the server they run, from any screen, so each
  app gets one About dialog around the same content as the About panel.
requirements:
  - id: R1
    text: Shows the page and server versions and the app's slot content, focuses Close and closes with it or Escape.
    test: tests/formDialogs.test.ts
  - id: R2
    text: When `reportable`, offers reporting a problem and re-emits the report to the app.
    test: tests/formDialogs.test.ts
a11y:
  pattern: WAI-ARIA APG modal dialog
  keyboard: Focus starts on Close, Escape closes, Tab stays inside
consumers: ["a consumer app"]
static_twin: ui-about (src/static/ui.js)
alternatives_rejected:
  - { option: keep a small version-only dialog, reason: the branded content should also be mountable on an about page }
sources:
  - docs/design/app-shell-v2.md
  - https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/
---

Use it for the app's About entry in the menu or user panel. For an `/about` route mount `UiAboutPanel` directly, and do
not use this dialog for release notes, that is `UiWhatsNew`.
