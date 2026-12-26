<script setup lang="ts">
import { useUiIcons } from "@evocaslab/ui";

// The composable gives the path (the app's override included); the markup is yours.
const icon = useUiIcons();
</script>

<template>
  <p class="chip" role="status">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="icon('success')" /></svg>
    Saved
  </p>
</template>

<style scoped>
.chip {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.25rem 0.75rem;
  border: 1px solid currentcolor;
  border-radius: 999px;
}
.chip svg {
  width: 1.25rem;
  height: 1.25rem;
  fill: currentcolor;
}
</style>
