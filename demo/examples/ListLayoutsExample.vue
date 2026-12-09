<script setup lang="ts">
import { ref } from "vue";

import { cardsLayout, defineList, defineListLayout, tableLayout, UiListToolbar, UiListView, useList } from "@evocaslab/ui";

interface Item {
  id: string;
  title: string;
  status: string;
}

// `defaultListLayouts` is [tableLayout, cardsLayout] (table: columns, density, row height, group by; cards: card
// size, sort, group by). A layout is data, so an app can narrow one: here the table offers only columns and density.
const layouts = [defineListLayout({ ...tableLayout, icon: "▤", options: ["columns", "density"] }), cardsLayout];

const definition = defineList<Item>({
  id: "demo.layouts",
  rowId: (row) => row.id,
  columns: [
    { key: "title", label: "Title", pinned: true, sortable: true },
    { key: "status", label: "Status", sortable: true },
  ],
  // The toolbar shows a button per layout and, in its options group, only what the current layout declares.
  // A saved view keeps the layout and those settings (card size, density) and puts them back.
  layouts,
});

const rows = ref<readonly Item[]>([
  { id: "1", title: "Quarterly report", status: "draft" },
  { id: "2", title: "Supply plan", status: "approved" },
  { id: "3", title: "Training notes", status: "draft" },
]);
const list = useList(definition, { rows, total: ref(3), error: ref<unknown>(null) });
</script>

<template>
  <UiListToolbar :list="list" />
  <UiListView :list="list" label="Documents" />
</template>
