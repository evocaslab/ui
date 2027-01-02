<script setup lang="ts">
import { computed, ref, watchEffect } from "vue";

import { defineList, quickFilterCounts, UiListToolbar, UiListView, useList } from "@evocaslab/ui";

interface Ticket {
  id: string;
  title: string;
  owner: string;
  status: string;
  team: string;
}

const STATUSES = ["open", "waiting", "closed"];
const TEAMS = ["Billing", "Platform", "Mobile", "Support"];
// 10 000 rows, generated the same way every time (the performance measure in e2e/list-perf.spec.ts relies on it).
const all: Ticket[] = Array.from({ length: 10_000 }, (_, index) => ({
  id: `P-${String(index + 1).padStart(5, "0")}`,
  title: `Task ${String(index + 1)}: ${index % 5 === 0 ? "nightly import is late" : "check the invoice totals"}`,
  owner: `Person ${String((index % 37) + 1)}`,
  status: STATUSES[index % 3] ?? "open",
  team: TEAMS[index % 4] ?? "Support",
}));

const definition = defineList<Ticket>({
  id: "demo.performance",
  rowId: (row) => row.id,
  columns: [
    { key: "id", label: "Task", pinned: true },
    { key: "title", label: "Title" },
    { key: "owner", label: "Owner" },
    { key: "team", label: "Team" },
    { key: "status", label: "Status" },
  ],
  filters: [
    { key: "status", label: "Status", kind: "multi", options: STATUSES.map((value) => ({ value, label: value })) },
  ],
  quickFilters: [
    { key: "open", label: "Open", filters: { status: ["open"] } },
    { key: "closed", label: "Closed", filters: { status: ["closed"] } },
  ],
  // Every row on one page in a sticky table: above 500 rows only the rows in view render (virtual rows).
  table: { sticky: true },
  pageSize: 10_000,
  // The table on a phone too, to show virtual rows there; `?view=cards` shows the cards, 200 at a time.
  phoneCards: false,
  urlView: { key: "view" },
});

// A local in-memory source: the page filters the rows itself (a server would do it for a real list).
const rows = ref<readonly Ticket[]>([]);
const total = ref(0);
const quickCounts = ref<Record<string, number>>({});
const list = useList(definition, { rows, total, quickCounts });
const matching = computed(() => {
  const { q, filters } = list.query;
  const search = q.toLowerCase();
  const statuses = filters["status"] ?? [];
  return all.filter((row) => (statuses.length === 0 || statuses.includes(row.status)) && (search === "" || row.title.toLowerCase().includes(search)));
});
watchEffect(() => {
  rows.value = matching.value;
  total.value = matching.value.length;
  quickCounts.value = quickFilterCounts(all, definition, list.query);
});
</script>

<template>
  <div>
    <UiListToolbar :list="list" />
    <UiListView :list="list" label="Tasks (10 000)" />
  </div>
</template>
