<script setup lang="ts">
import { UiListPager, UiLoadSection } from "@evocaslab/ui";
</script>

<template>
  <!-- A section with no answer and an error, and a pager that waits while its list is read again -->
  <div style="display: grid; gap: 1rem">
    <div data-demo-state="section-error">
      <UiLoadSection :pending="false" error="The server is not reachable." label="Load charts">
        <p>The section's content.</p>
      </UiLoadSection>
    </div>
    <div data-demo-state="pager-disabled">
      <UiListPager :page="2" :size="10" :total="95" :sizes="[10, 25, 50]" disabled />
    </div>
  </div>
</template>
