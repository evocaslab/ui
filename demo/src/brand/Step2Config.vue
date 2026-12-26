<script setup lang="ts">
import { provide } from "vue";

import { UI_ICONS, UiBanner, uiIconsKey } from "@evocaslab/ui";

// In an app: app.provide(uiIconsKey, { success: ... }) once, for every component.
provide(uiIconsKey, { success: UI_ICONS.bookmark });
</script>

<template>
  <UiBanner tone="success">The report was saved.</UiBanner>
</template>
