---
component: UiSecondFactorBanner
status: stable
since: "0.49.0"
why: >-
  When a second factor is required, people must be told the last day of the grace period, and afterwards why their
  session is limited; an app kept its own banner for this.
requirements:
  - id: R1
    text: Renders nothing without a deadline or `must-enrol`.
    test: tests/secondFactorBanner.test.ts
  - id: R2
    text: With a deadline it is an alert-region warning that names the day and has a button emitting `enrol`.
    test: tests/secondFactorBanner.test.ts
  - id: R3
    text: With `must-enrol` it is an error without a button, and wins over a deadline.
    test: tests/secondFactorBanner.test.ts
  - id: R4
    text: Takes its texts from the shell config.
    test: tests/secondFactorBanner.test.ts
a11y:
  pattern: Banner in an alert region with a button for the next step
  keyboard: Tab to the button, Enter or Space activates
consumers:
  - UiSecurityPanel
static_twin: none
alternatives_rejected: []
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/alert/
---

Use it at the top of signed-in pages while a required second factor is missing. It only informs: the server must
enforce the deadline and the limited session.

Do not use it to suggest an optional factor; it is worded as a requirement. `UiSecurityPanel` already shows it when
given `deadline` or `must-enrol`.
