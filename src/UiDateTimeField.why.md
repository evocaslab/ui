---
component: UiDateTimeField
status: stable
since: "0.56.0"
why: >-
  The native datetime-local input takes its 24-hour or AM/PM form from the browser locale and cannot be told
  otherwise, so by default this joins a date input and a UiTimeField that follows the user's own hour cycle.
requirements:
  - id: R1
    text: "A date and a typed time join into YYYY-MM-DDTHH:MM; the model is empty until both are set."
    test: tests/timeFormat.test.ts
  - id: R2
    text: "An existing value is shown in the chosen hour cycle and the pair has no axe violations."
    test: tests/timeFormat.test.ts
  - id: R3
    text: "With the native hour cycle it is the browser's datetime-local input."
    test: tests/dateColorFields.test.ts
a11y:
  pattern: "two labelled inputs, or one native datetime-local input"
  keyboard: "native keys in the date input; Enter commits the typed time"
consumers:
  - demo/examples/DateColorFieldsExample.vue
static_twin: none
alternatives_rejected:
  - { option: "datetime-local as the default", reason: "its hour cycle follows the browser locale and cannot be forced" }
sources: []
---

Use it for a local date and time that a person sets. The value carries no time zone, so the caller decides which zone
it means.

Pass the user's hour cycle setting. In split mode `disabled` and `required` reach both inputs, but `min`, `max`, `step`
and `name` do not (a `min` with a time cannot be split cleanly between the two parts), so use the native cycle where
those constraints matter. The time input's name and the invalid-time text come from the shell texts
(`dateTimeTimePart`, `timeInvalid`).
