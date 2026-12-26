---
component: UiSignInMethodSwitch
status: stable
since: "0.49.0"
why: >-
  A person with more than one second factor has to pick which to use at sign-in, and an app kept its own local control
  for that choice.
requirements:
  - id: R1
    text: Offers one native radio per method in the given order, in a fieldset with a legend, as one group, bound with `v-model`.
    test: tests/signInMethodSwitch.test.ts
  - id: R2
    text: Renders nothing with one method or none.
    test: tests/signInMethodSwitch.test.ts
  - id: R3
    text: Disables every radio when `disabled`.
    test: tests/signInMethodSwitch.test.ts
a11y:
  pattern: WAI-ARIA APG radio group, built from native radios in a fieldset
  keyboard: Tab enters the group, arrow keys move the choice
consumers:
  - demo/examples/SecondFactorExample.vue
static_twin: none
alternatives_rejected: []
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/radio/
---

Use it on a sign-in step where the account has several second factors. The app renders the chosen method's form itself.

It is not for the proof before a sensitive change inside the app: `UiStepUpDialog` has its own method choice, which
includes the password.
