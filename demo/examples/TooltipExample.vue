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

  <!-- A stacked list of icon buttons: placement="end" keeps each tooltip off the rows above and below -->
  <ul data-demo-state="tooltip-stacked-list" style="display: grid; gap: 0.25rem; list-style: none; padding: 0; margin: 1rem 0 0; inline-size: 12rem">
    <li v-for="row in ['first', 'second', 'third']" :key="row">
      <UiTooltip text="Move up" placement="end">
        <button type="button" :aria-label="`Move ${row} item up`">↑</button>
      </UiTooltip>
    </li>
  </ul>
</template>
