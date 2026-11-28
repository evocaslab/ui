<script setup lang="ts">
import { UiBanner } from "@evocaslab/ui";
</script>

<template>
  <div style="display: grid; gap: 0.75rem">
    <UiBanner title="Planned maintenance" dismissible persist-key="demo-maintenance">
      The service is read-only on Sunday from 02:00 to 03:00.
    </UiBanner>
    <UiBanner tone="warning" title="Old browser">
      Some pages may look wrong.
      <template #action><a href="https://example.com/browsers">Update</a></template>
    </UiBanner>
    <UiBanner tone="error" dismissible>The last save failed. Your changes are kept on this page.</UiBanner>
  </div>
</template>
