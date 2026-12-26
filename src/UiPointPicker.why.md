---
component: UiPointPicker
status: experimental
since: "0.69.0"
why: >-
  A map picker written by hand usually works only with a mouse and shows the choice only as a pin; this one also sets
  the point from the keyboard and writes the coordinates as text.
requirements:
  - id: R1
    text: A click or tap on the map sets the point
    test: tests/mapPicker.test.ts
  - id: R2
    text: Enter or Space on the focused map sets the point at the middle of the view
    test: tests/mapPicker.test.ts
  - id: R3
    text: The pin follows the model and the coordinates are written and announced
    test: tests/mapPicker.test.ts
  - id: R4
    text: A real browser sets a point by click and by keyboard, readable in light and dark, with no tile request to the network
    test: e2e/map-picker.spec.ts
a11y:
  pattern: An application region with a visible cross for the keyboard and a status line with the chosen point
  keyboard: Arrows move the map, plus and minus zoom, Enter or Space sets the point
consumers:
  - demo/examples/MapPickerExample.vue
static_twin: none
alternatives_rejected:
  - { option: a focusable pin moved by arrows, reason: "a second tab stop and a second set of arrow keys on top of the map's own" }
sources:
  - https://leafletjs.com/examples/accessibility/
  - https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html
---

Use it in a form that needs one point, such as a delivery or meeting place; the model is `{ lat, lng }` or `null`. Pair
it with `UiAddressSearch` by setting the model from a result, for people who know the address and not the spot.
