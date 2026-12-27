---
component: UiStatusBar
status: stable
since: "0.62.0"
why: >-
  Says what an app is doing as a row of label and value items, in plain Vue without Vuetify, and speaks the changes that
  matter through its own live regions.
requirements:
  - id: R1
    text: Each item reads as label and value, with a decorative icon whose shape differs by tone
    test: tests/activityComponents.test.ts
  - id: R2
    text: A long value stays whole in the text and the title
    test: tests/activityComponents.test.ts
  - id: R3
    text: The status and alert live regions exist before any text and are filled in place
    test: tests/activityComponents.test.ts
  - id: R4
    text: It is a region named by label, Status by default
    test: tests/activityComponents.test.ts
  - id: R5
    text: Rows and long values wrap, and the busy spinner stops under reduced motion
    test: tests/activityComponents.test.ts
a11y:
  pattern: Named region with a polite status and an alert live region
  keyboard: Nothing to operate; controls in the end slot are reached by Tab
consumers:
  - UiActivityLog
static_twin: none
alternatives_rejected: []
sources: []
---

Use it to keep the state of connections, sync or a version in view. Put only the text that should be spoken into
announcement or alert. Do not use it for a one-off message about an action.
