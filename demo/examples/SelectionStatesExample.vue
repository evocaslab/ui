<script setup lang="ts">
import { UiSelectionBar } from "@evocaslab/ui";
</script>

<template>
  <!-- All matching rows were selected and the filters changed since: the bar says so. -->
  <div data-demo-state="selection-stale">
    <UiSelectionBar page="all" :count="42" :total="42" :page-size="10" matching stale />
  </div>
  <!-- While a bulk action runs, the app disables the page checkbox. -->
  <div data-demo-state="selection-disabled" style="margin-top: 1rem">
    <UiSelectionBar page="none" :count="0" :total="42" :page-size="10" :matching="false" disabled hint="Selecting is off while a bulk action runs" />
  </div>
</template>
