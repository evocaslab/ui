<script setup lang="ts">
import { ref } from "vue";

import { defineList, UiFiltersPanel, useList } from "@evocaslab/ui";

interface Item {
  id: string;
  title: string;
}

const definition = defineList<Item>({
  id: "demo.filter-options",
  rowId: (row) => row.id,
  urlPrefix: "o.",
  columns: [{ key: "title", label: "Title", pinned: true }],
  filters: [
    // A server that does not answer yet, and one that fails.
    { key: "team", label: "Team", kind: "select", options: () => new Promise<never>(() => undefined) },
    { key: "region", label: "Region", kind: "select", options: () => Promise.reject(new Error("503")) },
  ],
});
const list = useList(definition, { rows: ref<readonly Item[]>([]), total: ref(0), error: ref<unknown>(null) });
</script>

<template>
  <!-- Open Filters: Team says it is loading, Region says it failed and offers "Try again" -->
  <div data-demo-state="filter-options-loading">
    <div data-demo-state="filter-options-failed">
      <p>Options that are slow or fail:</p>
      <UiFiltersPanel :list="list" :chips="false" />
    </div>
  </div>
</template>
