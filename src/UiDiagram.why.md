---
component: UiDiagram
status: experimental
since: "0.75.0"
why: >-
  Atlas drawings are shown by Atlas pages, folio documents and Vue apps. One interaction script for all of them keeps
  the keys, the lit path and the accessibility the same, instead of a copy in each.
requirements:
  - id: R1
    text: A box pins on Enter or a click and its upstream and downstream path is lit; Escape clears.
    test: tests/diagramBehaviour.test.ts
  - id: R2
    text: Arrow keys walk the graph, steps light it breadth-first, and f, 0, + and - fit and zoom.
    test: tests/diagramBehaviour.test.ts
  - id: R3
    text: Without script and in print the picture is complete and unzoomed, under a strict CSP.
    test: e2e/static-diagram.spec.ts
a11y:
  pattern: A group of toggle buttons inside the picture, with a status line and a described tooltip
  keyboard: >-
    Tab reaches the buttons and boxes; Enter or Space pins; Right, Left, Up and Down walk; Escape clears; f fits, + and -
    zoom, 0 resets, Shift + arrows pan
consumers:
  - demo/examples/DiagramExample.vue
static_twin: ui-diagram (src/static/diagram.js)
alternatives_rejected:
  - option: The script inside ui.js
    reason: every page would load it; charts and appearance are opt-in files for the same reason
  - option: Controls drawn inside the SVG, as Atlas's own script does
    reason: plain buttons are smaller, follow the page theme and print rules, and need no text measuring
sources: []
---

The drawing stays Atlas's: this element only adds controls and marks around it, and reads the marks listed in
[docs/diagram.md](../docs/diagram.md).
