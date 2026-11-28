<script setup lang="ts">
import { computed, ref, watchEffect } from "vue";

import { defineList, UiListToolbar, UiListView, UiQuadrantBoard, useList, useQuadrantItems } from "@evocaslab/ui";

interface Task {
  id: number;
  title: string;
  quadrant: string;
  done: boolean;
}

const quadrants = [
  { key: "do", title: "Do now", hint: "Urgent and important" },
  { key: "plan", title: "Plan", hint: "Important, not urgent" },
  { key: "delegate", title: "Delegate", hint: "Urgent, not important" },
  { key: "drop", title: "Drop", hint: "Neither" },
];
const all = ref<Task[]>([
  { id: 1, title: "Fix the invoice bug", quadrant: "do", done: false },
  { id: 2, title: "Write the quarterly plan", quadrant: "plan", done: false },
  { id: 3, title: "Answer old emails", quadrant: "delegate", done: false },
  { id: 4, title: "Sort the photo archive", quadrant: "drop", done: true },
]);
let next = 5;

// The app's own layouts: "Quadrants" joins Table and Cards; "Details" (pane: true) is the table with a pane beside it
// that shows the clicked row. urlView keeps the layout in the URL (?layout=details); a phone-width visitor starts on cards.
const definition = defineList<Task>({
  id: "demo.quadrants",
  rowId: (row) => String(row.id),
  views: [
    { id: "quadrants", label: "Quadrants", icon: "▦" },
    { id: "details", label: "Details", pane: true },
  ],
  urlView: { key: "layout", default: (width) => (width < 600 ? "cards" : "table") },
  columns: [
    { key: "title", label: "Title", sortable: true, pinned: true },
    { key: "quadrant", label: "Quadrant", value: (row) => quadrants.find((q) => q.key === row.quadrant)?.title ?? "" },
  ],
  filters: [{ key: "done", label: "Hide done", kind: "bool" }],
});
const rows = ref<readonly Task[]>([]);
const total = ref(0);
const list = useList(definition, { rows, total });
const matching = computed(() =>
  all.value
    .filter((row) => row.title.toLowerCase().includes(list.query.q.toLowerCase()))
    .filter((row) => list.query.filters.done === undefined || !row.done),
);
watchEffect(() => {
  rows.value = matching.value;
  total.value = matching.value.length;
});
// The toolbar's search and filters reach the board through the list's visible rows.
const items = useQuadrantItems(list, (row) => ({ id: row.id, title: row.title, quadrant: row.quadrant, done: row.done }));

const find = (id: number | string): Task | undefined => all.value.find((task) => task.id === id);
function move(id: number | string, to: string): void {
  const task = find(id);
  if (task) task.quadrant = to;
}
function toggle(id: number | string, done: boolean): void {
  const task = find(id);
  if (task) task.done = done;
}
function create(quadrant: string, title: string): void {
  all.value.push({ id: next, title, quadrant, done: false });
  next += 1;
}
</script>

<template>
  <UiListToolbar :list="list" />
  <UiListView :list="list" label="Tasks">
    <template #view-quadrants>
      <UiQuadrantBoard
        add-title
        :items="items"
        :quadrants="quadrants"
        @move="({ id, to }) => move(id, to)"
        @toggle-done="({ id, done }) => toggle(id, done)"
        @create="({ quadrant, title }) => create(quadrant, title)"
      />
    </template>
    <template #view-details="{ activeId }">
      <p v-if="activeId === null">Click a row to see its details.</p>
      <dl v-else>
        <dt>Title</dt>
        <dd>{{ find(Number(activeId))?.title }}</dd>
        <dt>Quadrant</dt>
        <dd>{{ quadrants.find((q) => q.key === find(Number(activeId))?.quadrant)?.title }}</dd>
      </dl>
    </template>
  </UiListView>
</template>
