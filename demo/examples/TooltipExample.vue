<script setup lang="ts">
import { UiTooltip } from "@evocaslab/ui";
</script>

<template>
  <!-- An icon-only button: aria-label is its name, the tooltip its description -->
  <UiTooltip text="Reloads the list from the server">
    <button type="button" aria-label="Refresh">⟳</button>
  </UiTooltip>

  <!-- A plain text chip: focusable makes it a tab stop so keyboard users reach the description -->
  <UiTooltip focusable placement="top">
    <span>Draft</span>
    <template #content>Only you can see a draft until it is published.</template>
  </UiTooltip>
</template>
