<script setup lang="ts">
import { ref, watchEffect } from "vue";

import { defineList, UiConfirmHost, UiListPaging, UiListToolbar, UiListView, useList } from "@evocaslab/ui";

interface Ticket {
  id: string;
  title: string;
  owner: string;
  status: string;
  team: string;
  opened: string;
}

const STATUSES = ["open", "waiting", "closed"];
const TEAMS = ["Billing", "Platform", "Mobile", "Support"];
const all: Ticket[] = Array.from({ length: 1000 }, (_, index) => ({
  id: `T-${String(index + 1).padStart(4, "0")}`,
  title: `Ticket ${String(index + 1)}: ${index % 3 === 0 ? "export fails for a large report with many filters" : "login page slow"}`,
  owner: `Person ${String((index % 23) + 1)}`,
  status: STATUSES[index % 3] ?? "open",
  team: TEAMS[index % 4] ?? "Support",
  opened: `2026-${String((index % 12) + 1).padStart(2, "0")}-${String((index % 28) + 1).padStart(2, "0")}`,
}));
const log: string[] = [];

const definition = defineList<Ticket>({
  id: "demo.tickets-table",
  rowId: (row) => row.id,
  columns: [
    { key: "id", label: "Ticket", pinned: true },
    { key: "title", label: "Title" },
    { key: "owner", label: "Owner" },
    { key: "team", label: "Team" },
    { key: "opened", label: "Opened" },
    { key: "status", label: "Status", stick: "end" },
  ],
  rowActions: [
    { key: "assign", label: "Assign to me", run: (row) => log.push(`assigned ${row.id}`) },
    { key: "close", label: "Close", confirm: true, when: (row) => row.status !== "closed", run: (row) => log.push(`closed ${row.id}`) },
    { key: "delete", label: "Delete", destructive: true, run: (row) => log.push(`deleted ${row.id}`) },
  ],
  // Sticky header and first column, the Status column pinned to the end, resize handles, row heights, one actions menu
  // per row; above 500 rows only the rows in view render.
  table: { sticky: true, resize: true, rowHeights: true, actionsMenu: true },
  pageSize: 1000,
  pageSizes: [50, 200, 1000],
  loadMore: true,
});

// A source that holds every row: it hands the list the range the paging asks for (a server would fetch it).
const rows = ref<readonly Ticket[]>([]);
const list = useList(definition, { rows, total: ref(all.length) });
watchEffect(() => {
  const { offset, limit } = list.range.value;
  rows.value = all.slice(offset, offset + limit);
});
</script>

<template>
  <div>
    <UiListToolbar :list="list" />
    <UiListView :list="list" label="Tickets">
      <template #expand="{ row }">
        <p>{{ row.title }}. Owner {{ row.owner }}, team {{ row.team }}, opened {{ row.opened }}.</p>
      </template>
    </UiListView>
    <UiListPaging :list="list" />
    <UiConfirmHost />
  </div>
</template>
