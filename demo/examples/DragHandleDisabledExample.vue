<script setup lang="ts">
import { UiDragHandle } from "@evocaslab/ui";
</script>

<template>
  <!-- A row that cannot be moved keeps its grip, off -->
  <p data-demo-state="drag-disabled" style="display: flex; align-items: center; gap: var(--ui-space-2)">
    <UiDragHandle label="Move the cover page" disabled />
    <span>Cover page (always first)</span>
  </p>
</template>
