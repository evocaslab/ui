<script setup lang="ts">
import { computed, ref, watchEffect } from "vue";

import { defineList, useList } from "@evocaslab/ui";

interface Task {
  id: string;
  title: string;
  status: string;
}

const all: Task[] = Array.from({ length: 23 }, (_, index) => ({
  id: String(index + 1),
  title: `Task ${index + 1}`,
  status: index % 3 === 0 ? "done" : "open",
}));

const definition = defineList<Task>({
  id: "demo.tasks",
  rowId: (row) => row.id,
  pageSize: 5,
  defaultSort: { key: "title", direction: "asc" },
  // A named order the server defines (here: the highest id first); `sort=newest` in the URL.
  sorts: [{ key: "newest", label: "Newest first" }],
  columns: [
    { key: "title", label: "Title", sortable: true, pinned: true },
    { key: "status", label: "Status", sortable: true },
  ],
  filters: [
    {
      key: "status",
      label: "Status",
      kind: "multi",
      options: [
        { value: "open", label: "Open" },
        { value: "done", label: "Done" },
      ],
    },
  ],
});

const opened = ref("");
const rows = ref<readonly Task[]>([]);
const total = ref(0);
// The source is yours: here a local array stands in for the server.
const list = useList(definition, { rows, total }, { onOpen: (row) => (opened.value = row.title) });

const matching = computed(() => {
  const { q, sort, filters } = list.query;
  const found = all
    .filter((row) => row.title.toLowerCase().includes(q.toLowerCase()))
    .filter((row) => filters.status === undefined || filters.status.includes(row.status));
  if (sort?.key === "newest") {
    found.sort((a, b) => Number(b.id) - Number(a.id));
  } else if (sort !== null) {
    const key = sort.key as keyof Task;
    found.sort((a, b) => a[key].localeCompare(b[key], undefined, { numeric: true }) * (sort.direction === "asc" ? 1 : -1));
  }
  return found;
});
const pageRows = computed(() => matching.value.slice((list.query.page - 1) * 5, list.query.page * 5));
watchEffect(() => {
  rows.value = pageRows.value;
  total.value = matching.value.length;
});
</script>

<template>
  <div tabindex="0" @keydown="list.onKeydown">
    <label>Search <input class="demo-input" v-model="list.query.q" type="search" /></label>
    <button type="button" @click="list.setFilter('status', ['open'])">Only open</button>
    <button type="button" @click="list.clearFilters()">Clear filters</button>
    <button type="button" @click="list.query.sort = { key: 'newest', direction: 'asc' }">Newest first</button>
    <button type="button" @click="list.toggleSort('title')">Sort by title</button>
    <p v-if="list.active.value.length > 0">
      Filtered by: <span v-for="chip in list.active.value" :key="chip.key">{{ chip.label }}: {{ chip.text }}; </span>
    </p>
    <p>{{ matching.length }} match, {{ list.selection.count(matching.length) }} selected. Focus the box, then j / k / x / Enter.</p>
    <ul>
      <li v-for="row in pageRows" :key="row.id" :aria-current="list.focusedId.value === row.id">
        <input type="checkbox" :aria-label="`Select ${row.title}`" :checked="list.selection.isSelected(row.id)" @change="list.selection.toggle(row.id)" />
        {{ row.title }} ({{ row.status }})
      </li>
    </ul>
    <p v-if="list.status.value === 'no-results'">No match yet. Clear the filters above.</p>
    <button type="button" @click="list.selection.selectAllMatching()">Select all {{ matching.length }}</button>
    <p>Opened: {{ opened }}. Query now: <code>{{ $route.query }}</code></p>
  </div>
</template>
