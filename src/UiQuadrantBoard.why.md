---
component: UiQuadrantBoard
status: stable
since: "0.26.0"
why: >-
  A task matrix such as the Eisenhower one must work without dragging. This board moves items with buttons, so the
  keyboard path is complete and dragging is only a shortcut, and it keeps no state of its own.
requirements:
  - id: R1
    text: Shows labelled quadrants with counts and empty text and has no axe violations.
    test: tests/quadrantBoard.test.ts
  - id: R2
    text: Moves an item with a keyboard-reachable button and also by drag and drop onto another quadrant.
    test: tests/quadrantBoard.test.ts
  - id: R3
    text: With add-title, Enter creates a task with the trimmed title and Escape cancels; focus returns to Add task.
    test: tests/quadrantBoard.test.ts
a11y:
  pattern: Labelled groups with move buttons and checkboxes
  keyboard: Tab to checkboxes, Move to buttons and Add task; Enter adds and Escape cancels in the title field
consumers:
  - demo/examples/QuadrantBoardExample.vue
static_twin: none
alternatives_rejected:
  - { option: drag and drop as the only way to move, reason: no complete keyboard path }
sources: []
---

Use it for tasks sorted into a few named quadrants, where the parent updates the items from the events. Do not use it
for a workflow with many columns or for a plain list.
