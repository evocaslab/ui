<script setup lang="ts">
import { ref } from "vue";

import { defineList, UiFiltersPanel, UiListToolbar, UiQuickFilters, UiSortChips, UiViewMenu, useList, type SortLevel } from "@evocaslab/ui";

interface Item {
  id: string;
  title: string;
  status: string;
}

const definition = defineList<Item>({
  id: "demo.toolbar",
  rowId: (row) => row.id,
  columns: [
    { key: "title", label: "Title", pinned: true, sortable: true },
    { key: "status", label: "Status", sortable: true },
  ],
  filters: [
    { key: "status", label: "Status", kind: "multi", facet: true, none: true, options: ["draft", "approved"].map((value) => ({ value, label: value })) },
    // Options from the server: a loader runs once, when the panel opens (or a URL value needs its label).
    { key: "owner", label: "Owner", kind: "select", options: async () => Promise.resolve([{ value: "ann", label: "Ann" }, { value: "bo", label: "Bo" }]) },
    { key: "title", label: "Title", kind: "text" },
    { key: "created", label: "Created", kind: "date-range" },
  ],
  // One-click chips above the table; pass their counts as `quickCounts` in the source.
  quickFilters: [{ key: "drafts", label: "Drafts", filters: { status: ["draft"] } }],
});

const list = useList(definition, { rows: ref<readonly Item[]>([]), total: ref(0), error: ref<unknown>(null) });
const levels = ref<SortLevel<"title" | "status">[]>([{ field: "title", desc: false }]);
</script>

<template>
  <UiListToolbar :list="list">
    <template #order>
      <UiSortChips v-model="levels" :fields="['title', 'status']" :label="(field) => field" />
    </template>
  </UiListToolbar>

  <p>The two parts on their own, in a custom toolbar:</p>
  <div style="display: flex; flex-wrap: wrap; gap: 0.5rem">
    <UiQuickFilters :list="list" />
    <UiFiltersPanel :list="list" :chips="false" />
    <UiViewMenu :list="list" />
  </div>
</template>
