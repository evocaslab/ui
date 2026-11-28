<script setup lang="ts">
import { UiZoomBox } from "@evocaslab/ui";

// Any SVG with a viewBox goes in the slot: the box sets its width from the zoom. For a box of your own, the same logic
// is useDiagramZoom(boxRef), whose handlers you bind on that box.
const steps = ["Start", "Check", "Review", "Done"];
</script>

<template>
  <UiZoomBox title="Four steps">
    <svg viewBox="0 0 640 160" role="img" aria-label="Four steps in a row: Start, Check, Review, Done">
      <g v-for="(step, i) in steps" :key="step">
        <rect :x="20 + i * 160" y="50" width="120" height="60" rx="8" fill="none" stroke="currentColor" stroke-width="2" />
        <text :x="80 + i * 160" y="86" text-anchor="middle" font-size="16" fill="currentColor">{{ step }}</text>
        <line v-if="i < steps.length - 1" :x1="140 + i * 160" y1="80" :x2="180 + i * 160" y2="80" stroke="currentColor" stroke-width="2" />
      </g>
    </svg>
  </UiZoomBox>
  <p>Press + or - inside the box to zoom, 0 to reset, and the arrow keys to move while zoomed.</p>
</template>
