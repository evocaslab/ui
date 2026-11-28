<script setup lang="ts">
import { ref } from "vue";

import { UiQuadrantBoard } from "@evocaslab/ui";

const quadrants = [
  { key: "do", title: "Do now", hint: "Urgent and important" },
  { key: "plan", title: "Plan", hint: "Important, not urgent" },
  { key: "delegate", title: "Delegate", hint: "Urgent, not important" },
  { key: "drop", title: "Drop", hint: "Neither" },
];
const items = ref([
  { id: 1, title: "Fix the invoice bug", quadrant: "do", done: false },
  { id: 2, title: "Write the quarterly plan", quadrant: "plan", done: false },
  { id: 3, title: "Answer old emails", quadrant: "delegate", done: false },
]);
let next = 4;

function move(id: number | string, to: string): void {
  const item = items.value.find((i) => i.id === id);
  if (item) item.quadrant = to;
}
function toggle(id: number | string, done: boolean): void {
  const item = items.value.find((i) => i.id === id);
  if (item) item.done = done;
}
function add(quadrant: string): void {
  items.value.push({ id: next, title: `New task ${next}`, quadrant, done: false });
  next += 1;
}
</script>

<template>
  <UiQuadrantBoard
    focus
    :items="items"
    :quadrants="quadrants"
    @move="({ id, to }) => move(id, to)"
    @toggle-done="({ id, done }) => toggle(id, done)"
    @add="add"
  />
</template>
