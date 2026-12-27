---
component: UiDateField
status: stable
since: "0.56.0"
why: >-
  A date entry that keeps the browser's own picker, keyboard and locale format by using the native date input, while
  the value stays an ISO day and the label, hint and errors look and read like the other fields.
requirements:
  - id: R1
    text: "By default it is the native date input with its label, min, max and an ISO day as the model."
    test: tests/dateColorFields.test.ts
  - id: R2
    text: "Errors are described on the input and the field passes axe."
    test: tests/dateColorFields.test.ts
  - id: R3
    text: "With `calendar`, a button opens a modal date dialog that moves by day, week, month and year from the keyboard."
    test: tests/calendar.test.ts
  - id: R4
    text: "Picking a day or pressing Escape closes the dialog and returns focus to its button; Tab stays inside it."
    test: tests/calendar.test.ts
  - id: R5
    text: "min and max limit both the focus and the buttons of the dialog."
    test: tests/calendar.test.ts
a11y:
  pattern: "native date input; the optional calendar follows the APG date picker dialog"
  keyboard: "native segments in the input; in the dialog arrows, PageUp and PageDown (with Shift for a year), Home, End, Enter, Space and Escape"
consumers:
  - UiDateTimeField
static_twin: none
alternatives_rejected: []
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/
---

Use it for a calendar day with no time of day. Turn on `calendar` when people need to see weekdays or neighbouring
dates while choosing, or when the browser's picker is not enough.

For a moment in time use UiDateTimeField, and for a time alone use UiTimeField. It does not pick ranges.
