---
component: UiZoomBox
status: stable
since: "0.56.0"
why: >-
  A large SVG diagram needs zooming and panning with mouse, touch and keyboard. This box does it without a library and
  prints the whole picture unzoomed.
requirements:
  - id: R1
    text: Is a focusable group named by the title or a default name, with named zoom buttons that stop at the limits.
    test: tests/zoomBox.test.ts
  - id: R2
    text: Plus, minus and 0 zoom and reset, and arrow keys pan only while zoomed and only on the box itself.
    test: tests/zoomBox.test.ts
  - id: R3
    text: Ctrl + wheel, double click, drag and pinch zoom or pan; a plain wheel does not zoom.
    test: tests/zoomBox.test.ts
  - id: R4
    text: Prints unzoomed and restores the zoom afterwards.
    test: tests/zoomBox.test.ts
a11y:
  pattern: Focusable named group with icon buttons and a polite zoom level
  keyboard: Plus or equals zooms in, minus out, 0 resets; arrow keys pan while zoomed
consumers:
  - demo/examples/ZoomBoxExample.vue
static_twin: none
alternatives_rejected: []
sources: []
---

Use it for an SVG with a viewBox that is bigger than its place on the page; the picture needs its own text
alternative. Do not use it for charts, which have their own frame and zoom.
