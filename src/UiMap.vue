<script setup lang="ts">
import type { Map as LeafletMap } from "leaflet";
import { computed, useAttrs, useId, useTemplateRef } from "vue";

import "./map/map.css";
import { DEFAULT_CELL_SIZE, DEFAULT_MAX_MARKERS, type MapMarker } from "./map/groupPoints";
import { useDarkPage } from "./map/useDarkPage";
import { useLeafletMap, type MapPoint } from "./map/useLeafletMap";
import { useMapPoints } from "./map/useMapPoints";
import { useShellText } from "./shell/shellText";

defineOptions({ inheritAttrs: false });

/**
 * A themed map base (`@evocaslab/ui/map`, needs the `leaflet` peer): raster tiles from the app's `tile-url` template
 * (`{z}`, `{x}`, `{y}`) with the app's `credit` shown on the map (the `credit` slot when it needs links); no provider is
 * built in. The keyboard works on the focused map (arrows move it, `+` and `-` zoom), and `hint` says so under it. In a
 * dark page (`data-theme`, or the `dark` prop) it takes `dark-tile-url`, or darkens the given tiles. It measures itself
 * again when its size changes; the height is `--ui-map-height`. Pass `points` to draw grouped markers (at most
 * `max-markers` in `cell-size` px grid cells); `selected` marks one point (or the group that holds it), `select` emits
 * a clicked point id and `select-group` emits the ids of a group that cannot open further. `ready` gives the Leaflet
 * map for the app's own layers; the `overlay` slot lies over the map. Other attributes go to the focusable map element.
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
    hint?: string | undefined;
    points?: readonly MapMarker[] | undefined;
    selected?: string | null | undefined;
    cellSize?: number;
    maxMarkers?: number;
  }>(),
  {
    darkTileUrl: undefined,
    center: undefined,
    zoom: 2,
    maxZoom: 19,
    dark: undefined,
    hint: undefined,
    points: undefined,
    selected: null,
    cellSize: DEFAULT_CELL_SIZE,
    maxMarkers: DEFAULT_MAX_MARKERS,
  },
);
const emit = defineEmits<{ ready: [map: LeafletMap]; select: [id: string]; selectGroup: [ids: string[]] }>();

const text = useShellText();
const attrs = useAttrs();
const id = `ui-map-${useId()}`;
const element = useTemplateRef<HTMLElement>("element");
const pageDark = useDarkPage(element);
const dark = computed(() => props.dark ?? pageDark.value);

const map = useLeafletMap({
  element,
  center: () => props.center ?? { lat: 0, lng: 0 },
  zoom: () => props.zoom,
  maxZoom: () => props.maxZoom,
  tileUrl: () => (dark.value && props.darkTileUrl !== undefined ? props.darkTileUrl : props.tileUrl),
  zoomTitles: { zoomInTitle: text.mapZoomIn, zoomOutTitle: text.mapZoomOut },
  onReady: (ready) => emit("ready", ready),
});

useMapPoints({
  map,
  points: () => props.points,
  selected: () => props.selected,
  cellSize: () => props.cellSize,
  maxMarkers: () => props.maxMarkers,
  onSelect: (pointId) => emit("select", pointId),
  onSelectGroup: (ids) => emit("selectGroup", ids),
});

const viewAttrs = computed<Record<string, unknown>>(() => {
  const { class: _class, style: _style, "aria-describedby": _described, ...rest } = attrs;
  return rest;
});
const describedBy = computed(() => (typeof attrs["aria-describedby"] === "string" ? `${id}-hint ${attrs["aria-describedby"]}` : `${id}-hint`));
</script>

<template>
  <div class="ui-map" :class="[{ 'ui-map--dim': dark && darkTileUrl === undefined }, attrs.class]" :style="attrs.style as never">
    <div class="ui-map__frame">
      <!-- Leaflet adds its own classes here: no bound class, or a re-render would drop them. -->
      <div ref="element" class="ui-map__view" role="application" :aria-label="label" :aria-describedby="describedBy" v-bind="viewAttrs" />
      <slot name="overlay" />
      <p class="ui-map__credit"><slot name="credit">{{ credit }}</slot></p>
    </div>
    <p :id="`${id}-hint`" class="ui-map__hint">{{ hint ?? text.mapKeys }}</p>
  </div>
</template>
