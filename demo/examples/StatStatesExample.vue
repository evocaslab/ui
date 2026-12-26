<script setup lang="ts">
import { UiStatCard } from "@evocaslab/ui";
</script>

<template>
  <!-- A card waiting for its figure, and one whose figure could not be read -->
  <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr)); gap: 0.75rem; max-width: 32rem">
    <div data-demo-state="stat-loading"><UiStatCard label="Open orders" loading /></div>
    <div data-demo-state="stat-error"><UiStatCard label="Revenue" error="The server is not reachable." /></div>
  </div>
</template>
