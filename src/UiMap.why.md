---
component: UiMap
status: experimental
since: "0.69.0"
why: >-
  An app that shows a map has to solve dark mode, resizing, the provider's credit, translated zoom buttons and saying
  the keyboard keys again each time, so one themed base carries them over a tile URL the app gives.
requirements:
  - id: R1
    text: The map is a named, focusable region drawn from the app's tile URL, with the app's credit and translated zoom buttons
    test: tests/mapPicker.test.ts
  - id: R2
    text: In a dark page it takes the dark tile URL, or darkens the given tiles
    test: tests/mapPicker.test.ts
  - id: R3
    text: It measures itself again when its size changes and removes the map with the component
    test: tests/mapPicker.test.ts
  - id: R4
    text: The root entry imports neither Leaflet nor the map files
    test: tests/entryPoints.test.ts
a11y:
  pattern: A named application region with its keys written under it, and native zoom links
  keyboard: Tab reaches the map and the zoom buttons; arrows move the map, plus and minus zoom
consumers:
  - UiPointPicker
static_twin: none
alternatives_rejected:
  - { option: MapLibre GL, reason: "vector tiles and WebGL are far heavier than a raster picker needs" }
  - { option: a built-in tile provider, reason: "each app has its own provider terms, key and credit" }
sources:
  - https://leafletjs.com/examples/accessibility/
---

Use it where an app shows a place, or as the base for the app's own layers (`ready` gives the Leaflet map). Why Leaflet
and what else was looked at: `docs/design/map-picker.md`.
