<script setup lang="ts">
import { UiScreenGuide } from "@evocaslab/ui";
</script>

<template>
  <!-- One guide per screen: `screen` is the storage key, so hiding it here does not hide the guide of another screen -->
  <UiScreenGuide
    screen="demo-tasks"
    title="Working with tasks"
    :steps="[
      'Type in the search box to find a task by its title.',
      'Open a task to see its details and change them.',
      'Use the filters to show only the tasks you need now.',
    ]"
    href="#/help-hint"
  />
  <!-- With a router, pass the link through the slot: <template #link><RouterLink to="/help">Read the full guide</RouterLink></template> -->
</template>
