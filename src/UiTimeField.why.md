---
component: UiTimeField
status: stable
since: "0.56.0"
why: >-
  The native time input takes its 24-hour or AM/PM form from the browser locale and cannot be forced, so an app with
  a user setting for the hour cycle needs a field that shows and parses the time the way the user chose.
requirements:
  - id: R1
    text: "The default is 24-hour text; typed forms are parsed on change and emitted as HH:mm."
    test: tests/timeFormat.test.ts
  - id: R2
    text: "The 12-hour cycle shows AM or PM and accepts a pm entry."
    test: tests/timeFormat.test.ts
  - id: R3
    text: "Enter commits; invalid text is marked and leaves the model alone; empty text clears it."
    test: tests/timeFormat.test.ts
  - id: R4
    text: "The native cycle keeps the browser's time input."
    test: tests/timeFormat.test.ts
  - id: R5
    text: "Neither cycle has axe violations."
    test: tests/timeFormat.test.ts
a11y:
  pattern: "labelled text input with aria-invalid, or the native time input"
  keyboard: "type the time and press Enter or leave the field"
consumers:
  - UiDateTimeField
static_twin: none
alternatives_rejected:
  - { option: "the native time input as the default", reason: "its hour cycle follows the browser locale and cannot be forced" }
sources: []
---

Use it for a time of day when the app lets people choose 24-hour or 12-hour display. If the browser locale is good
enough, set the native cycle and get the platform's picker.

It holds no date or time zone and picks no durations.
