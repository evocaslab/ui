<script setup lang="ts">
import L from "leaflet";
import type { LatLng, Map as LeafletMap, Marker } from "leaflet";
import { computed, useId, watch } from "vue";

import type { MapPoint } from "./map/useLeafletMap";
import { fmt } from "./lists/listText";
import { useShellText } from "./shell/shellText";
import UiMap from "./UiMap.vue";

/**
 * Pick one point on a map (`@evocaslab/ui/map`, needs the `leaflet` peer); `v-model` is `{ lat, lng }` or `null`.
 * A click or a tap sets it, the pin drags, and on the focused map Enter or Space sets it at the cross in the middle after
 * the arrows moved the map there. The chosen coordinates are written under the map and announced. The map is `UiMap`:
 * the same `tile-url`, `credit` (and slot), `label`, `dark-tile-url`, `dark`, `zoom`, `max-zoom`; `center` is where it
 * starts (by default the point it got, else 0, 0).
 */
const props = withDefaults(
  defineProps<{
    tileUrl: string;
    credit: string;
    label: string;
    darkTileUrl?: string | undefined;
    center?: MapPoint | undefined;
    zoom?: number;
    maxZoom?: number;
    dark?: boolean | undefined;
  }>(),
  { darkTileUrl: undefined, center: undefined, zoom: 2, maxZoom: 19, dark: undefined },
);
const model = defineModel<MapPoint | null>({ default: null });

const text = useShellText();
const id = `ui-picker-${useId()}`;
// Read once: a later pick must not move the map under the pointer.
const start = model.value ?? undefined;
const PIN = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 22S5 14.5 5 9a7 7 0 1 1 14 0c0 5.5-7 13-7 13zm0-10.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" fill-rule="evenodd"/></svg>';
let map: LeafletMap | undefined;
let pin: Marker | undefined;

const round = (value: number): number => Math.round(value * 1e6) / 1e6;
function pick(at: LatLng): void {
  const { lat, lng } = at.wrap();
  model.value = { lat: round(lat), lng: round(lng) };
}

function addPin(on: LeafletMap, at: MapPoint): Marker {
  // Not a tab stop: the keyboard sets the point on the map itself.
  const marker = L.marker([at.lat, at.lng], { draggable: true, keyboard: false, icon: L.divIcon({ className: "ui-map__pin", html: PIN, iconSize: [44, 44], iconAnchor: [22, 41] }) });
  marker.on("dragend", () => pick(marker.getLatLng()));
  return marker.addTo(on);
}

/** The pin follows the model; a point set from outside is brought into view. */
function sync(): void {
  if (map === undefined) return;
  const at = model.value;
  if (at === null) {
    pin?.remove();
    pin = undefined;
    return;
  }
  if (pin === undefined) pin = addPin(map, at);
  else pin.setLatLng([at.lat, at.lng]);
  if (!map.getBounds().contains([at.lat, at.lng])) map.panTo([at.lat, at.lng]);
}
watch(model, sync, { deep: true });

function onReady(ready: LeafletMap): void {
  map = ready;
  ready.on("click", (event) => pick(event.latlng));
  sync();
}

function onKeydown(event: KeyboardEvent): void {
  // Only the map itself: Enter on a zoom button zooms.
  if (event.target !== event.currentTarget || (event.key !== "Enter" && event.key !== " ") || map === undefined) return;
  event.preventDefault();
  pick(map.getCenter());
}

const chosen = computed(() => (model.value === null ? text.mapNoPoint : fmt(text.mapPoint, { lat: model.value.lat.toFixed(5), lng: model.value.lng.toFixed(5) })));
</script>

<template>
  <div class="ui-picker">
    <UiMap
      :tile-url="tileUrl"
      :dark-tile-url="darkTileUrl"
      :credit="credit"
      :label="label"
      :center="props.center ?? start"
      :zoom="zoom"
      :max-zoom="maxZoom"
      :dark="dark"
      :hint="text.mapPickKeys"
      :aria-describedby="id"
      @ready="onReady"
      @keydown="onKeydown"
    >
      <template #overlay><span class="ui-map__cross" aria-hidden="true" /></template>
      <template v-if="$slots.credit" #credit><slot name="credit" /></template>
    </UiMap>
    <p :id="id" class="ui-map__chosen" role="status">{{ chosen }}</p>
  </div>
</template>
