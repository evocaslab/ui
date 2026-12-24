<script setup lang="ts">
import { computed, ref } from "vue";

import { defineList, UiPageList, useList } from "@evocaslab/ui";
import type { List } from "@evocaslab/ui";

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

const list: List<Site> = useList(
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
  // A real page gives the query's loading and error refs too: the page then shows those states by itself.
  {
    rows: computed(() => sites.value.filter((site) => site.name.toLowerCase().includes(list.query.q.toLowerCase())).slice(list.range.value.offset, list.range.value.offset + list.range.value.limit)),
    total: computed(() => sites.value.filter((site) => site.name.toLowerCase().includes(list.query.q.toLowerCase())).length),
  },
  { refresh: () => undefined },
);
</script>

<template>
  <UiPageList title="Sites" :list="list" add-label="New site" @row-click="opened = `Opened ${$event.name}`" @add="opened = 'New site'">
    <template #row-actions="{ row }"><button type="button" :aria-label="`Archive ${row.name}`">Archive</button></template>
  </UiPageList>
  <p role="status">{{ opened }}</p>
</template>
