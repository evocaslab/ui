<script setup lang="ts">
import { UiBanner } from "@evocaslab/ui";
</script>

<template>
  <div class="own">
    <UiBanner tone="success">The report was saved.</UiBanner>
  </div>
</template>

<style scoped>
.own {
  --ui-banner-success: light-dark(#6a3fb5, #c7b0f5);
}
</style>
