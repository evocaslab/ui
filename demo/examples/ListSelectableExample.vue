<script setup lang="ts">
import { computed, ref } from "vue";

import { defineList, selectedIds, UiListToolbar, UiListView, useList } from "@evocaslab/ui";

interface Place {
  id: string;
  name: string;
  country: string;
}

const places: Place[] = [
  { id: "kyiv", name: "Kyiv", country: "Ukraine" },
  { id: "lviv", name: "Lviv", country: "Ukraine" },
  { id: "krakow", name: "Kraków", country: "Poland" },
  { id: "vienna", name: "Vienna", country: "Austria" },
];

// `selectable` shows the row checkboxes and the selection bar without bulk actions: the page acts on the picked rows
// itself (here an export button outside the list) and reads them with `selectedIds(list)`.
const definition = defineList<Place>({
  id: "demo.places-selectable",
  rowId: (row) => row.id,
  selectable: true,
  columns: [
    { key: "name", label: "Place", pinned: true },
    { key: "country", label: "Country" },
  ],
});

const list = useList(definition, { rows: ref(places), total: ref(places.length) });
const picked = computed(() => selectedIds(list, places));
const exported = ref("");
</script>

<template>
  <div>
    <UiListToolbar :list="list" />
    <UiListView :list="list" label="Places" />
    <p>
      <button type="button" :disabled="picked.length === 0" @click="exported = picked.join(', ')">Export the picked places</button>
    </p>
    <p aria-live="polite">Exported: {{ exported || "nothing yet" }}</p>
  </div>
</template>
