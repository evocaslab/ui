<script setup lang="ts">
import { ref } from "vue";

import { UiExternalLink } from "@evocaslab/ui";
import { UiMap, UiPointPicker } from "@evocaslab/ui/map";
import type { MapPoint } from "@evocaslab/ui/map";

// The demo draws its own tiles and fetches nothing: an app gives its provider's template and credit.
import { demoTiles } from "../data/tiles";

const point = ref<MapPoint | null>(null);
const office: MapPoint = { lat: 50.4501, lng: 30.5234 };
</script>

<template>
  <div style="display: grid; gap: 1rem; max-width: 36rem">
    <UiPointPicker v-model="point" :tile-url="demoTiles" credit="Demo tiles" label="Delivery point" :center="office" :zoom="13" />
    <div>
      <button type="button" :disabled="point === null" @click="point = null">Clear the point</button>
    </div>
    <UiMap :tile-url="demoTiles" credit="Demo tiles" label="Office location" :center="office" :zoom="15" style="--ui-map-height: 12rem">
      <template #credit>Demo tiles, <UiExternalLink href="https://leafletjs.com">Leaflet</UiExternalLink></template>
    </UiMap>
  </div>
</template>
