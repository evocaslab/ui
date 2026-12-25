<script setup lang="ts">
import { ref } from "vue";

import { UiAddressSearch } from "@evocaslab/ui";
import type { UiAddressResult } from "@evocaslab/ui";

interface Place extends UiAddressResult {
  lat: number;
  lng: number;
}

const PLACES: Place[] = [
  { id: "1", label: "1 Station Square", detail: "Old Town", lat: 50.441, lng: 30.489 },
  { id: "2", label: "12 Station Road", detail: "Riverside", lat: 50.452, lng: 30.514 },
  { id: "3", label: "7 Market Street", detail: "Old Town", lat: 50.447, lng: 30.521 },
];
// A stand-in for the app's geocoder call; a real one passes `signal` to fetch.
const search = async (query: string, _signal: AbortSignal): Promise<Place[]> => {
  if (query.toLowerCase() === "fail") throw new Error("offline");
  return PLACES.filter((place) => place.label.toLowerCase().includes(query.toLowerCase()));
};

const query = ref("");
const chosen = ref<Place | null>(null);
</script>

<template>
  <div style="display: grid; gap: 0.75rem; max-width: 28rem" data-demo-state="address-error">
    <UiAddressSearch v-model="query" label="Address" :search="search" hint="Try “station”; “fail” shows the error." @select="(place) => (chosen = place)">
      <template #credit>Addresses: the demo's own list</template>
    </UiAddressSearch>
    <p>{{ chosen === null ? "No address chosen." : `Chosen: ${chosen.label} (${chosen.lat}, ${chosen.lng})` }}</p>
  </div>
</template>
