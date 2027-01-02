<script setup lang="ts">
// A whole list-and-map page: 5,000 invented points grouped on the map and kept in step with the list.
// Fetches nothing over the network (uses inline demo data tiles).
import type { Map as LeafletMap } from "leaflet";
import { computed, ref } from "vue";
import { useRoute } from "vue-router";
import { defineNav, UiAppShell, UiBrand, UiNav } from "@evocaslab/ui";
import { UiSplit } from "@evocaslab/ui/layouts";
import { UiMap, type MapMarker, type MapPoint } from "@evocaslab/ui/map";

import { demoTiles } from "../data/tiles";

const POINT_COUNT = 5000;
const PAGE_SIZE = 20;
const CENTER: MapPoint = { lat: 50.4501, lng: 30.5234 };
const names = ["North depot", "River quay", "Park gate", "Station yard", "West siding", "Market hall"];

// Deterministic pseudo-random spread around the demo city so tests and timings stay reproducible.
function seedAt(index: number): number {
  const raw = Math.sin(index * 12.9898 + 78.233) * 43758.5453;
  return raw - Math.floor(raw);
}

const allPoints: MapMarker[] = Array.from({ length: POINT_COUNT }, (_, at) => {
  const lat = CENTER.lat + (seedAt(at * 2 + 1) - 0.5) * 0.24;
  const lng = CENTER.lng + (seedAt(at * 2 + 2) - 0.5) * 0.36;
  return {
    id: String(at + 1),
    lat: Math.round(lat * 1e5) / 1e5,
    lng: Math.round(lng * 1e5) / 1e5,
    name: `${names[at % names.length] ?? "Site"} #${String(at + 1)}`,
  };
});

const byId = new Map(allPoints.map((point) => [point.id, point]));
const selectedId = ref<string | null>(null);
const groupFilter = ref<Set<string> | null>(null);
const show = ref<"main" | "side">("main");
const mapCenter = ref<MapPoint>(CENTER);
const mapZoom = ref(11);
const leafletMap = ref<LeafletMap | null>(null);

const filteredPoints = computed(() => {
  const ids = groupFilter.value;
  return ids === null ? allPoints : allPoints.filter((point) => ids.has(point.id));
});

const selectedPoint = computed(() => (selectedId.value === null ? undefined : byId.get(selectedId.value)));
const visibleRows = computed(() => {
  const base = filteredPoints.value.slice(0, PAGE_SIZE);
  const chosen = selectedPoint.value;
  if (chosen === undefined || base.some((point) => point.id === chosen.id)) return base;
  return [chosen, ...base.slice(0, PAGE_SIZE - 1)];
});

function chooseRow(point: MapMarker): void {
  selectedId.value = point.id;
  mapCenter.value = { lat: point.lat, lng: point.lng };
  show.value = "side";
}

function chooseOnMap(id: string): void {
  selectedId.value = id;
  if (groupFilter.value !== null && !groupFilter.value.has(id)) groupFilter.value = null;
}

function chooseGroup(ids: string[]): void {
  groupFilter.value = new Set(ids);
}

function onMapReady(ready: LeafletMap): void {
  leafletMap.value = ready;
}

const groups = defineNav([
  {
    id: "main",
    label: "Demo",
    items: [
      { id: "listmap", label: "List and map", to: "/full/listmap" },
      { id: "components", label: "Components", to: "/", exact: true },
    ],
  },
]);
const icons: Record<string, string> = { listmap: "mdi-map-marker-multiple-outline", components: "mdi-view-grid-outline" };
const route = useRoute();
</script>

<template>
  <UiAppShell title="List and map" :path="route.path" persist-key="demo.full">
    <template #brand="{ variant }">
      <UiBrand name="Demo shop" :collapsed="variant === 'mark'">
        <template #logo><v-icon icon="mdi-storefront-outline" /></template>
      </UiBrand>
    </template>
    <template #nav="{ collapsed }">
      <UiNav :groups="groups" :url="route.path" label="Main" :collapsed="collapsed">
        <template #link="{ item, current }">
          <RouterLink :to="item.to" class="ui-nav__link" :title="item.label" :aria-current="current ? 'page' : undefined">
            <v-icon :icon="icons[item.id]" /><span class="ui-nav__label">{{ item.label }}</span>
          </RouterLink>
        </template>
      </UiNav>
    </template>
    <div class="pa-4 ui-sections">
      <h1 class="ui-text-title">Sites on a map</h1>
      <p class="ui-text-small" role="status" data-testid="listmap-status">
        <template v-if="selectedPoint !== undefined">Selected: {{ selectedPoint.name }} ({{ selectedPoint.id }})</template>
        <template v-else>{{ filteredPoints.length }} sites shown on the map.</template>
      </p>
      <UiSplit :show="show" persist-key="demo.full.listmap" data-testid="listmap-split">
        <template #main>
          <div class="ui-fields">
            <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem">
              <h2 class="ui-text-section">Sites</h2>
              <button v-if="groupFilter !== null" type="button" class="ui-listmap__clear" @click="groupFilter = null">
                Clear group filter
              </button>
            </div>
            <ul class="ui-listmap__rows" aria-label="Sites">
              <li v-for="point in visibleRows" :key="point.id">
                <button
                  type="button"
                  class="ui-listmap__row"
                  :class="{ 'ui-listmap__row--selected': point.id === selectedId }"
                  :aria-pressed="point.id === selectedId"
                  :data-point-row="point.id"
                  @click="chooseRow(point)"
                >
                  <span>{{ point.name }}</span>
                  <span class="ui-text-small">{{ point.lat.toFixed(3) }}, {{ point.lng.toFixed(3) }}</span>
                </button>
              </li>
            </ul>
          </div>
        </template>
        <template #side="{ split }">
          <div class="ui-fields ui-listmap__map-pane">
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem">
              <h2 class="ui-text-section">Map</h2>
              <v-btn v-if="!split" variant="outlined" @click="show = 'main'">Back to the list</v-btn>
            </div>
            <UiMap
              :tile-url="demoTiles"
              credit="Demo tiles"
              label="Sites map"
              :center="mapCenter"
              :zoom="mapZoom"
              :points="filteredPoints"
              :selected="selectedId"
              style="--ui-map-height: 28rem"
              @ready="onMapReady"
              @select="chooseOnMap"
              @select-group="chooseGroup"
            />
          </div>
        </template>
      </UiSplit>
    </div>
  </UiAppShell>
</template>

<style scoped>
.ui-listmap__rows {
  display: grid;
  gap: 0.25rem;
  margin: 0;
  padding: 0;
  list-style: none;
}
.ui-listmap__row {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0.5rem;
  width: 100%;
  min-height: 44px;
  padding: 0.5rem 0.75rem;
  border: 1px solid var(--ui-border-strong, currentColor);
  border-radius: var(--ui-control-radius, 0.5rem);
  background: var(--ui-surface, Canvas);
  color: var(--ui-ink, CanvasText);
  font: inherit;
  text-align: start;
  cursor: pointer;
}
.ui-listmap__row--selected {
  border-inline-start: 4px solid var(--ui-primary, Highlight);
  font-weight: 600;
}
.ui-listmap__clear {
  min-height: 44px;
  padding: 0.25rem 0.75rem;
  border: 1px solid var(--ui-border-strong, currentColor);
  border-radius: var(--ui-control-radius, 0.5rem);
  background: var(--ui-surface, Canvas);
  color: var(--ui-ink, CanvasText);
  font: inherit;
  cursor: pointer;
}
.ui-listmap__map-pane {
  position: sticky;
  top: 1rem;
}
@media (forced-colors: active) {
  .ui-listmap__row--selected {
    border-inline-start-color: Highlight;
    background: SelectedItem;
    color: SelectedItemText;
  }
}
</style>
