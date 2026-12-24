<script setup lang="ts">
import { ref } from "vue";

import { defineList, UiPageList, useClientList } from "@evocaslab/ui";

interface Site {
  id: string;
  name: string;
  owner: string;
}

const sites = ref<Site[]>([
  { id: "1", name: "North yard", owner: "Alex" },
  { id: "2", name: "Harbour", owner: "Sam" },
  { id: "3", name: "Old mill", owner: "Kim" },
]);
const opened = ref("Pick a row.");

// The rows are all here, so `useClientList` searches, sorts and pages them. For a server-side list use `useList` and give
// it the query's `loading` and `error` refs: the page shows those states by itself.
const list = useClientList(
  defineList<Site>({
    id: "page-list-demo",
    columns: [
      { key: "name", label: "Name", pinned: true },
      { key: "owner", label: "Owner" },
    ],
    rowId: (site) => site.id,
    pageSizes: [2, 10],
    pageSize: 2,
  }),
  sites,
  { refresh: () => undefined },
);
</script>

<template>
  <UiPageList title="Sites" :list="list" add-label="New site" @row-click="opened = `Opened ${$event.name}`" @add="opened = 'New site'">
    <template #row-actions="{ row }"><button type="button" :aria-label="`Archive ${row.name}`">Archive</button></template>
  </UiPageList>
  <p role="status">{{ opened }}</p>
</template>
