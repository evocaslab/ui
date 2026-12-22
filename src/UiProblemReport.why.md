---
component: UiProblemReport
status: stable
since: "0.65.0"
why: >-
  A fixer needs the version, page, browser and recent errors, which people rarely type; the dialog fills them in, lets
  the person see and untick each one and leaves the sending to the app.
requirements:
  - id: R1
    text: It shows the prefilled fields and errors as tick boxes, with only the errors the app marked ticked
    test: tests/problemReport.test.ts
  - id: R2
    text: Only allow-listed query keys of the page are kept
    test: tests/problemReport.test.ts
  - id: R3
    text: Secret-looking values in the person's text and in the errors are redacted in the built report
    test: tests/problemReport.test.ts
  - id: R4
    text: Submit gets the report without the unticked fields, then the reference is shown and sent is emitted
    test: tests/problemReport.test.ts
  - id: R5
    text: It does not send without a description of what happened
    test: tests/problemReport.test.ts
  - id: R6
    text: A failed send keeps the dialog and the typed text and shows an alert
    test: tests/problemReport.test.ts
  - id: R7
    text: Without submit it offers Copy as text and the issue link, and says when the link was cut
    test: tests/problemReport.test.ts
  - id: R8
    text: Focus starts in What happened and Escape closes the dialog
    test: tests/problemReport.test.ts
a11y:
  pattern: WAI-ARIA modal dialog with a form; the prefilled details are a native disclosure
  keyboard: Focus starts in What happened, Tab reaches the fields, details and buttons, Space ticks a box, Escape closes
consumers:
  - UiAboutPanel
  - UiErrorPage
  - UiErrorSnack
  - demo/examples/ProblemReportExample.vue
static_twin: none
alternatives_rejected: []
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/
---

Use it behind a "Report a problem" entry, shown only when problemReportAvailable is true for the app's submit callback or
issue URL. Do not use it for general feedback forms with other fields, or expect the library to post anything itself.
