<script setup lang="ts">
import { UiBanner } from "@evocaslab/ui";
</script>

<template>
  <div style="display: grid; gap: 0.75rem">
    <UiBanner data-demo-state="info" title="Planned maintenance" dismissible persist-key="demo-maintenance">
      The service is read-only on Sunday from 02:00 to 03:00.
    </UiBanner>
    <UiBanner data-demo-state="warning" tone="warning" title="Old browser">
      Some pages may look wrong.
      <template #action><a href="https://example.com/browsers">Update</a></template>
    </UiBanner>
    <UiBanner data-demo-state="success" tone="success">The report was saved.</UiBanner>
    <UiBanner data-demo-state="error" tone="error" retry dismissible>The last save failed. Your changes are kept on this page.</UiBanner>
    <UiBanner icon="none">A plain notice with no icon.</UiBanner>
    <UiBanner data-demo-state="dismissible" persist-key="demo-dismissible" dismissible>
      Dismiss this notice; it stays dismissed on the next visit.
    </UiBanner>
  </div>
</template>
