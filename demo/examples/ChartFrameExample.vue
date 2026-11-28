<script setup lang="ts">
import { computed, ref } from "vue";

import { UiChartFrame } from "@evocaslab/ui";

// Any chart library goes in the slot; this one is a plain SVG line drawn at the size the frame gives.
const values = [12, 18, 15, 24, 21, 30, 27, 35, 31, 40, 36, 44];
const fit = ref(false);
// "Zoom" here is the last six points; a real chart library sets zoomed from its own scale.
const zoomed = ref(false);
const shown = computed(() => (zoomed.value ? values.slice(-6) : values));

function points(width: number, height: number): string {
  const data = shown.value;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const pad = 16;
  return data
    .map((value, i) => {
      const x = pad + (i * (width - 2 * pad)) / Math.max(data.length - 1, 1);
      const y = height - pad - ((value - min) * (height - 2 * pad)) / Math.max(max - min, 1);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}
</script>

<template>
  <UiChartFrame v-model:fit="fit" title="Orders per week" :zoomed="zoomed" :height="240" @reset="zoomed = false">
    <template #toolbar>
      <button type="button" class="ui-chart__btn" :disabled="zoomed" @click="zoomed = true">Last 6 weeks</button>
    </template>
    <template #default="{ width, height }">
      <svg v-if="width > 0" :width="width" :height="height" role="img" aria-label="Orders per week, rising from 12 to 44">
        <rect x="0" y="0" :width="width" :height="height" fill="none" stroke="currentColor" stroke-opacity="0.2" />
        <polyline :points="points(width, height)" fill="none" stroke="currentColor" stroke-width="2" />
      </svg>
    </template>
  </UiChartFrame>
  <p>Fit to screen: {{ fit ? "on" : "off" }}. Press f inside the frame to toggle it, 0 to reset the zoom.</p>
</template>
