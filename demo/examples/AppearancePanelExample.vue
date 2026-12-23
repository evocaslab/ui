<script setup lang="ts">
import { computed, ref } from "vue";

import { UiAppearancePanel } from "@evocaslab/ui";
import type { AppearanceValue, ThemePanelDefaults } from "@evocaslab/ui";

// Demo-only: a detached element, so the demo page itself keeps its look. An app omits `root` (it defaults to <html>).
const stage = document.createElement("div");
const defaults: ThemePanelDefaults = { preset: "light", accent: "#1D4ED8" };
const appearance = ref<AppearanceValue>();
const summary = computed(() => (appearance.value === undefined ? "nothing chosen yet" : JSON.stringify(appearance.value)));
</script>

<template>
  <UiAppearancePanel v-model:appearance="appearance" :defaults="defaults" storage-name="demo.theme-panel" :root="stage" style="max-width: 40rem">
    <template #advanced>
      <label style="display: flex; align-items: center; gap: 0.5rem; min-height: 44px"><input type="checkbox" /> Show the quota meter</label>
    </template>
  </UiAppearancePanel>
  <p role="status">Chosen: {{ summary }}</p>
</template>
