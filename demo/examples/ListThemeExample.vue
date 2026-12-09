<script setup lang="ts">
import { ref } from "vue";

import { defineList, UiListView, useList } from "@evocaslab/ui";

interface Place {
  id: string;
  name: string;
  country: string;
}

const places: Place[] = [
  { id: "kyiv", name: "Kyiv", country: "Ukraine" },
  { id: "lviv", name: "Lviv", country: "Ukraine" },
  { id: "krakow", name: "Kraków", country: "Poland" },
];

const definition = defineList<Place>({
  id: "demo.places-theme",
  rowId: (row) => row.id,
  columns: [
    { key: "name", label: "Place", pinned: true },
    { key: "country", label: "Country" },
  ],
});

const list = useList(definition, { rows: ref(places), total: ref(places.length) });
</script>

<template>
  <!-- Theme hooks set on a wrapper: a Vuetify app maps them to its typography and hover colour instead. -->
  <div class="list-theme-demo">
    <UiListView :list="list" label="Places in a themed table" />
  </div>
</template>

<style scoped>
.list-theme-demo {
  --ui-list-font: 400 0.875rem/1.425 system-ui, sans-serif;
  --ui-list-row-height: 52px;
  --ui-list-row-hover: color-mix(in srgb, currentColor 12%, transparent);
}
</style>
