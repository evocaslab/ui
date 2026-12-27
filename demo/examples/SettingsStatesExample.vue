<script setup lang="ts">
import { UiSettingsCard } from "@evocaslab/ui";
</script>

<template>
  <!-- An autosave that failed: the card keeps the value and says why -->
  <div data-demo-state="settings-error">
    <UiSettingsCard title="Time zone" status="error" error="The server did not save the change.">
      <p>Europe/Kyiv</p>
    </UiSettingsCard>
  </div>
</template>
