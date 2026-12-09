<script setup lang="ts">
import { ref, watchEffect } from "vue";

import { defineList, UiConfirmHost, UiListPaging, UiListToolbar, UiListView, useList } from "@evocaslab/ui";

// 1,000 tickets (id, title, owner, status, team, opened) from the demo's data (`?data=worst` swaps them).
import { demoData, type DemoTicket as Ticket } from "../data";

const all = demoData.tickets;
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
