<script setup lang="ts">
import { computed, ref, watchEffect } from "vue";

import { browserSavedViewsStore, defineList, UiListToolbar, UiListView, UiRefreshButton, UiToastHost, useList } from "@evocaslab/ui";

import { demoData } from "../data";

interface Task {
  id: string;
  title: string;
  status: string;
}

// 23 tasks from the demo's data: "Task 1" to "Task 23", open, doing and done in turn.
const all: Task[] = [...demoData.tasks];

const definition = defineList<Task>({
  id: "demo.views",
  rowId: (row) => row.id,
  pageSize: 8,
  boardBy: "status",
  map: true,
  searchIn: [
    { key: "title", label: "Title" },
    { key: "status", label: "Status" },
  ],
  calendar: true,
  columns: [
    { key: "title", label: "Title", sortable: true, pinned: true },
    { key: "status", label: "Status", sortable: true },
  ],
  filters: [
    {
      key: "status",
      label: "Status",
      kind: "multi",
      options: ["open", "doing", "done"].map((value) => ({ value, label: value })),
    },
  ],
  rowActions: [{ key: "open", label: "Open", run: (row) => (message.value = `Opened ${row.title}`) }],
  bulkActions: [
    {
      key: "archive",
      label: "Archive",
      destructive: true,
      run: (target) => (message.value = `Archive ${target.mode === "ids" ? target.ids.length : "all matching"}`),
    },
  ],
});

// Sharing is the app's: it names whom a view can be shared with, and its server store returns other users' views with
// `owner` set (read-only here). The demo has no server, so it puts one such view into the browser store.
const shareTargets = [{ value: "team", label: "Support team" }];
const store = browserSavedViewsStore();
const stored = store.read("demo.views");
if (!stored.some((view) => view.name === "Team queue")) {
  store.write("demo.views", [...stored, { name: "Team queue", owner: "Ann", sharedWith: "team", query: { q: "", sort: null, filters: { status: ["doing"] } } }]);
}

const message = ref("");
const rows = ref<readonly Task[]>([]);
const total = ref(0);
const failing = ref(false);
const error = ref<unknown>(null);
// `refresh` is the app's refetch: "Try again" and the stale marker's Refresh call it; `autoRefresh: 60` would run it
// every minute (skipped while `list.editing` is true or the tab is hidden). `onOpen` is Enter on the focused row.
const refreshes = ref(0);
const list = useList(definition, { rows, total, error }, {
  refresh: () => {
    failing.value = false;
    refreshes.value += 1;
  },
  onOpen: (row) => (message.value = `Opened ${row.title}`),
});
// The auto-refresh interval is a field of a saved view: save a view with "Every minute", change the choice and the view
// shows as changed; applying it sets the interval again. A view saved without one keeps the user's current interval.
// The button only shows and changes it (v-model); the list does the polling.
const interval = list.autoRefresh;
// A saved filter keeps only search and filters (its own icon and tone under Saved views); applying it keeps the sort
// and layout. "Save current filters" in the menu makes one; an app's `viewsStore` may answer with promises.
if (list.views.kind("Open tasks") === undefined) {
  list.views.saveFilters("Open tasks", { page: 1, q: "", sort: null, filters: { status: ["open"] } });
}

const matching = computed(() => {
  const { q, qIn, sort, filters } = list.query;
  const fields: ("title" | "status")[] = qIn === "status" ? ["status"] : qIn === "title" ? ["title"] : ["title", "status"];
  const found = all
    .filter((row) => fields.some((field) => row[field].toLowerCase().includes(q.toLowerCase())))
    .filter((row) => filters.status === undefined || filters.status.includes(row.status));
  if (sort !== null) {
    const key = sort.key === "status" ? "status" : "title";
    found.sort((a, b) => a[key].localeCompare(b[key], undefined, { numeric: true }) * (sort.direction === "asc" ? 1 : -1));
  }
  return found;
});
watchEffect(() => {
  rows.value = matching.value.slice((list.query.page - 1) * 8, list.query.page * 8);
  total.value = matching.value.length;
  error.value = failing.value ? new Error("demo") : null;
});
</script>

<template>
  <UiListToolbar :list="list" :share-targets="shareTargets" />
  <!-- The undo of a removed view, once "Manage views" is closed. An app has one host, in its shell. -->
  <UiToastHost />
  <UiRefreshButton v-model="interval" storage-key="demo.views" :loading="list.refreshing.value" :updated-at="list.updatedAt.value" @refresh="list.refresh?.()" />
  <p data-testid="refresh-count">Refreshed {{ refreshes }} times.</p>
  <UiListView :list="list" label="Tasks" add-label="Add a task" @add="message = 'Add a task'">
    <!-- Stub map: your map library goes here; each marker is a button that selects its row. -->
    <template #map="{ rows: shown, activeId, hoveredId, select, hover }">
      <ul class="demo-map" aria-label="Map markers">
        <li v-for="row in shown" :key="row.id">
          <button
            type="button"
            :aria-pressed="activeId === row.id"
            :data-hovered="hoveredId === row.id"
            @click="select(row.id)"
            @mouseenter="hover(row.id)"
            @mouseleave="hover(null)"
            @focus="hover(row.id)"
            @blur="hover(null)"
          >
            {{ row.title }}
          </button>
        </li>
      </ul>
    </template>
    <!-- Stub calendar: your calendar goes here; each entry is a button on its row's day that selects the row. -->
    <template #calendar="{ rows: shown, activeId, select }">
      <ol class="demo-calendar" aria-label="Calendar days">
        <li v-for="row in shown" :key="row.id">
          Nov {{ row.id }}:
          <button type="button" :aria-pressed="activeId === row.id" @click="select(row.id)">{{ row.title }}</button>
        </li>
      </ol>
    </template>
  </UiListView>
  <button type="button" @click="failing = !failing">Toggle error state</button>
  <p>{{ message }}</p>
</template>
