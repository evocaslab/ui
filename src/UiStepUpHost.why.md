---
component: UiStepUpHost
status: experimental
since: "0.67.0"
why: >-
  The step-up dialog is presentational; an app also needs one shared pending request, the proof calls and an answer for
  every request that waits.
requirements:
  - id: R1
    text: One dialog answers every waiting request, and stays open on a refused proof.
    test: tests/signInFlow.test.ts
  - id: R2
    text: Closing, unmounting or having no method answers false.
    test: tests/signInFlow.test.ts
a11y:
  pattern: Modal dialog of UiStepUpDialog
  keyboard: Enter submits, Esc closes and focus returns to the opener
consumers:
  - demo/examples/StepUpHostExample.vue
static_twin: none
alternatives_rejected:
  - { option: a shared module-level state, reason: "tests and several app instances would share one dialog" }
sources: []
---

Mount it once, near the root, with the object from `createStepUp`.
