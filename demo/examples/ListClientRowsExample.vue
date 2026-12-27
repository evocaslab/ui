<script setup lang="ts">
import { computed, ref } from "vue";

import { applyListQuery, defineList, emptyQuery, listOptionsOf, UiListPaging, UiListToolbar, UiListView, useClientList } from "@evocaslab/ui";

interface Shipment {
  id: string;
  title: string;
  placeId: string;
  placeName: string;
  /** ISO day. */
  due: string;
  weight: number;
}

const places = [
  { id: "12", name: "Kyiv" },
  { id: "7", name: "Lviv" },
  { id: "3", name: "Odesa" },
];
// The rows the page already holds (fetched once); the list searches, filters, sorts and pages them here.
const shipments: Shipment[] = Array.from({ length: 14 }, (_, index) => {
  const place = places[index % places.length] ?? { id: "", name: "" };
  const day = String(1 + ((index * 7) % 28)).padStart(2, "0");
  const month = String(1 + ((index * 5) % 12)).padStart(2, "0");
  return { id: String(index + 1), title: `Shipment ${String(index + 1)}`, placeId: place.id, placeName: place.name, due: `2026-${month}-${day}`, weight: 1200 - index * 87 };
});

const shownDay = (iso: string): string => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

const base = defineList<Shipment>({
  id: "demo.client-rows",
  rowId: (row) => row.id,
  pageSize: 5,
  defaultSort: { key: "due", direction: "asc" },
  urlPrefix: "c.",
  columns: [
    { key: "title", label: "Shipment", sortable: true, pinned: true },
    // Shown and searched by name, filtered and counted by id: the URL keeps `c.f.place=12`.
    { key: "place", label: "Place", sortable: true, value: (row) => row.placeName, filterValue: (row) => row.placeId },
    // Shown as "5 Mar 2026", sorted by the ISO day.
    { key: "due", label: "Due", sortable: true, value: (row) => shownDay(row.due), sortValue: (row) => row.due },
    // `align: "end"`: the header and the cells sit at the end edge, with tabular figures.
    { key: "weight", label: "Weight, kg", sortable: true, align: "end", value: (row) => String(row.weight), sortValue: (row) => row.weight },
  ],
});
// The facet's options come from the rows themselves: id as value, the shown name as label.
const definition = defineList<Shipment>({
  ...base,
  filters: [{ key: "place", label: "Place", kind: "multi", facet: true, options: listOptionsOf(shipments, base, "place") }],
});

// `loading` and `error` are the refs of the page's own fetch: the list shows its skeleton and the error with Retry
// (`UiListView` emits `retry`). This page holds its rows already; the buttons below switch the two on.
const loading = ref(false);
const error = ref<unknown>(null);
const list = useClientList(definition, shipments, { loading, error });
function fetchState(next: "loaded" | "loading" | "failed"): void {
  loading.value = next === "loading";
  // A string is a cause the user may read; any other error shows the generic text.
  error.value = next === "failed" ? "The shipment service did not answer." : null;
}

// The same rules without a list, for a summary or a test: the first three Kyiv shipments by due day.
const nextInKyiv = computed(() =>
  applyListQuery(shipments, definition, { ...emptyQuery(definition), filters: { place: ["12"] }, size: 3 }).rows.map((row) => `${row.title} (${shownDay(row.due)})`),
);
</script>

<template>
  <div>
    <UiListToolbar :list="list" />
    <UiListView :list="list" label="Shipments" @retry="fetchState('loaded')" />
    <UiListPaging :list="list" />
    <p>Next in Kyiv: {{ nextInKyiv.join(", ") }}</p>
    <p style="display: flex; flex-wrap: wrap; gap: 0.5rem">
      <button type="button" class="ui-btn" data-demo-state="client-rows-loading" @click="fetchState('loading')">Fetch is loading</button>
      <button type="button" class="ui-btn" data-demo-state="client-rows-error" @click="fetchState('failed')">Fetch failed</button>
      <button type="button" class="ui-btn" @click="fetchState('loaded')">Fetch answered</button>
    </p>
  </div>
</template>
