---
id: B-261127-zoom-box-fullscreen-rtl
status: later
requested: 2026-11-27
request: R-2611270442-baaf
area: components
priority: -5
size: s
---

# UiZoomBox: fullscreen mode and right-to-left scrolling

`UiZoomBox` (from B-261127-ui-parts-from-poc) left out two parts to stay small:

- A fullscreen button (the Fullscreen API on the box, Escape leaves, focus returns to the button).
- Right-to-left scroll math: `zoomScroll` assumes `scrollLeft` grows from the start edge; in an RTL page it is
  negative in current browsers, so zooming about a point drifts.

Wait for an app that needs either (a diagram page in an RTL language, or a large overview).

## Done when

- A fullscreen toggle with an accessible name, a test for enter, Escape and focus return.
- An RTL e2e case where zoom about a point keeps the point in place.
