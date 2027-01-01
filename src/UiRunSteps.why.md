---
component: UiRunSteps
status: experimental
since: "0.86.0"
why: >-
  Apps show what ran, what runs, what failed and what is next, and each drew its own list. One list keeps the state
  words, the facts of a step and a retry that says what it will not repeat.
requirements:
  - id: R1
    text: Every state is a word and an icon shape, and a missing or unrecognised state is unknown, never done
    test: tests/runSteps.test.ts
  - id: R2
    text: Retry first names the finished steps that will not run again and emits only after that is confirmed
    test: tests/runSteps.test.ts
  - id: R3
    text: Focus stays in the step when the question opens, is cancelled or is confirmed
    test: tests/runSteps.test.ts
a11y:
  pattern: An ordered list with a name; the running step is aria-current="step"
  keyboard: Tab reaches each Retry button, Enter or Space opens the question, Escape cancels it
consumers:
  - demo/examples/RunStepsExample.vue
static_twin: none
alternatives_rejected:
  - { option: a node canvas, reason: "a vertical list is readable on a phone and by a screen reader; UiDiagram draws graphs" }
  - { option: a dialog to confirm a retry, reason: "the question belongs beside the step it is about" }
sources: []
---

Use it for the steps of one run, in order. For a graph of boxes and arrows use UiDiagram, and for a log of what the app
did use UiActivityLog.
