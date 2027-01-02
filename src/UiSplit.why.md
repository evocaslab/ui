---
component: UiSplit
status: experimental
since: "0.89.0"
why: >-
  A list beside its item or its map needs two panes that appear only when both fit their own box, keep the size a person
  chose and stay usable by keyboard; width rules that read the window get this wrong inside a narrow pane.
requirements:
  - id: R1
    text: Both panes show only when both minimums and the separator fit the component's own box
    test: tests/split.test.ts
  - id: R2
    text: The separator is one Tab stop with a value, moved by pointer and by arrows, Home, End and Delete
    test: tests/split.test.ts
  - id: R3
    text: The size survives a reload under the persist key
    test: e2e/full-pages.spec.ts
  - id: R4
    text: A pane that is not shown stays mounted, and focus that was in it moves to the shown pane
    test: tests/split.test.ts
a11y:
  pattern: WAI-ARIA window splitter (a focusable separator with a value)
  keyboard: Tab reaches the separator; Left and Right move it (Shift, bigger steps), Home and End go to the limits, Delete resets
consumers:
  - demo/examples/SplitExample.vue
  - demo/full/Split.vue
static_twin: none
alternatives_rejected:
  - { option: CSS container queries alone, reason: "a consumer changes its markup with the room, not only its style" }
  - { option: removing the hidden pane, reason: "its typed values and scroll position would be lost" }
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/windowsplitter/
---

Use it for a main part with a companion: a list beside its item, a list beside a map or a chart. Do not use it for a
dashboard grid or for columns of one form, which wrap by themselves.

The app decides which pane shows when there is room for one, with `show`; the component never navigates.
