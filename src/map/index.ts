// The `@evocaslab/ui/map` entry: a map base and a point picker over Leaflet, an optional peer dependency. The root entry
// must not import anything from here (tests/entryPoints.test.ts). Why Leaflet: docs/design/map-picker.md.
export { default as UiMap } from "../UiMap.vue";
export { default as UiPointPicker } from "../UiPointPicker.vue";
export type { MapPoint } from "./useLeafletMap";
