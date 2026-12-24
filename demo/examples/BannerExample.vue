<script setup lang="ts">
import { ref } from "vue";

import { UiBanner } from "@evocaslab/ui";

const retries = ref(0);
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
    <UiBanner data-demo-state="success" tone="success" title="Saved" dismissible>All changes are synced with the server.</UiBanner>
    <UiBanner data-demo-state="error" tone="error" dismissible>The last save failed. Your changes are kept on this page.</UiBanner>
    <UiBanner data-demo-state="retry" tone="error" retry @retry="retries += 1">
      Could not load recent activity.{{ retries > 0 ? ` Retried ${retries} time${retries === 1 ? "" : "s"}.` : "" }}
    </UiBanner>
    <UiBanner icon="none">A plain notice with no icon.</UiBanner>
    <UiBanner data-demo-state="dismissible" persist-key="demo-dismissible" dismissible>
      Dismiss this notice; it stays dismissed on the next visit.
    </UiBanner>
  </div>
</template>
