<script setup lang="ts">
import { computed } from "vue";

import { applyListQuery, defineList, emptyQuery, listOptionsOf, UiListPaging, UiListToolbar, UiListView, useClientList } from "@evocaslab/ui";

interface Shipment {
  id: string;
  title: string;
  placeId: string;
  placeName: string;
  /** ISO day. */
  due: string;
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
  return { id: String(index + 1), title: `Shipment ${String(index + 1)}`, placeId: place.id, placeName: place.name, due: `2026-${month}-${day}` };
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
  ],
});
// The facet's options come from the rows themselves: id as value, the shown name as label.
const definition = defineList<Shipment>({
  ...base,
  filters: [{ key: "place", label: "Place", kind: "multi", facet: true, options: listOptionsOf(shipments, base, "place") }],
});

const list = useClientList(definition, shipments);

// The same rules without a list, for a summary or a test: the first three Kyiv shipments by due day.
const nextInKyiv = computed(() =>
  applyListQuery(shipments, definition, { ...emptyQuery(definition), filters: { place: ["12"] }, size: 3 }).rows.map((row) => `${row.title} (${shownDay(row.due)})`),
);
</script>

<template>
  <div>
    <UiListToolbar :list="list" />
    <UiListView :list="list" label="Shipments" />
    <UiListPaging :list="list" />
    <p>Next in Kyiv: {{ nextInKyiv.join(", ") }}</p>
  </div>
</template>
