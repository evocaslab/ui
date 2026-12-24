<script setup lang="ts">
import { UiBanner } from "@evocaslab/ui";
</script>

<template>
  <UiBanner tone="success">
    The report was saved.
    <template #action><a href="#/use-your-brand">Open the report</a></template>
  </UiBanner>
</template>
