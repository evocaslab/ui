<script setup lang="ts">
import { UiListPager } from "@evocaslab/ui";
</script>

<template>
  <!-- The next rows are on the way: the button keeps the focus, says so and ignores presses -->
  <div data-demo-state="pager-loading-more">
    <UiListPager mode="more" :shown="40" has-more loading />
  </div>
</template>
