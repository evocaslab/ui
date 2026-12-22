---
component: UiDragHandle
status: stable
since: "0.74.0"
why: >-
  Dragging a row is not an option for everyone (keyboard, switch, touch); a reorder must also work by key.
requirements:
  - id: R1
    text: Up, Down, Home and End emit move; other keys and modified keys are left alone
    test: tests/actionButtons.test.ts
  - id: R2
    text: A disabled handle does nothing, and the handle keeps the focus after a move
    test: tests/actionButtons.test.ts
  - id: R3
    text: useReorder moves a dragged row on drop, and moveItem and moveTarget keep indexes inside the list
    test: tests/actionButtons.test.ts
a11y:
  pattern: A native button named for its row, with a key hint as its description
  keyboard: Up and Down move the row one place, Home and End to the ends
consumers: [demo/examples/ActionButtonsExample.vue]
static_twin: none
alternatives_rejected:
  - { option: drag and drop only, reason: "it cannot be used without a pointer (WCAG 2.5.7 asks for a single-pointer alternative)" }
sources:
  - https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html
---

Use it in a list of rows the user orders; the app changes its list with `moveItem` and announces the result.
