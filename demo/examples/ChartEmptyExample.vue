<script setup lang="ts">
import { UiChart, type ChartSpec } from "@evocaslab/ui";

const spec: ChartSpec = {
  kind: "bar",
  title: "Refunds per weekday",
  summary: "No refunds in this period.",
  x: { field: "day", label: "Weekday" },
  y: { field: "refunds", label: "Refunds" },
};
</script>

<template>
  <!-- No rows: the frame, the axis and an empty data table; the summary is where the page says why -->
  <div data-demo-state="chart-empty">
    <UiChart :spec="spec" :rows="[]" :height="200" />
  </div>
</template>
