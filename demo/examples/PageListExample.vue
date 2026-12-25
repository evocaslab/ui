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
    rowActions: [{ key: "archive", label: "Archive", run: (site) => (opened.value = `Archived ${site.name}`) }],
  }),
  sites,
);
</script>

<template>
  <!-- `action` is the page's main button; `add-label` offers the same in the list's empty state, and the header's then steps back. -->
  <UiPageList
    title="Sites"
    subtitle="The places your team looks after."
    :list="list"
    :action="{ label: 'New site', icon: 'add' }"
    add-label="New site"
    compact
    @action="opened = 'New site'"
    @add="opened = 'New site'"
    @row-click="opened = `Opened ${$event.name}`"
  />
  <p role="status">{{ opened }}</p>
</template>
