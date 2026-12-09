<script setup lang="ts">
import { ref } from "vue";

import { UiChart, type ChartRow, type ChartSpec } from "@evocaslab/ui";

// A time series with two series (legend toggles, drag or +/- to zoom) and a plain bar chart; both come with a data table.
const days = 60;
const start = Date.UTC(2026, 9, 1);
const queue: ChartRow[] = [];
for (let i = 0; i < days; i += 1) {
  const at = new Date(start + i * 86_400_000).toISOString().slice(0, 10);
  queue.push({ at, queue: "main", jobs: Math.round(20 + 12 * Math.sin(i / 5) + (i % 7)) });
  queue.push({ at, queue: "retry", jobs: Math.round(6 + 4 * Math.cos(i / 4) + (i % 3)) });
}
const queueSpec: ChartSpec = {
  kind: "line",
  title: "Queue length over time",
  summary: "The main queue swings between about 10 and 40 jobs; the retry queue stays under 15.",
  x: { field: "at", label: "Date", type: "time" },
  y: { field: "jobs", label: "Queue length", unit: "jobs", min: 0 },
  series: "queue",
};

const orders: ChartRow[] = [
  { day: "Mon", orders: 21 },
  { day: "Tue", orders: 34 },
  { day: "Wed", orders: 29 },
  { day: "Thu", orders: 48 },
  { day: "Fri", orders: 40 },
];
const ordersSpec: ChartSpec = {
  kind: "bar",
  title: "Orders per weekday",
  summary: "Orders peak on Thursday at 48.",
  x: { field: "day", label: "Weekday" },
  y: { field: "orders", label: "Orders", unit: "pcs" },
};
const warned = ref<string[]>([]);
</script>

<template>
  <UiChart :spec="queueSpec" :rows="queue" @warnings="warned = $event" />
  <p v-if="warned.length > 0">{{ warned[0] }}</p>
  <UiChart :spec="ordersSpec" :rows="orders" :height="240" />
</template>
