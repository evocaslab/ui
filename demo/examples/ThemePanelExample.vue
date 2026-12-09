<script setup lang="ts">
import { computed, ref } from "vue";

import { THEME_PRESETS, UiThemePanel } from "@evocaslab/ui";
import type { ThemePanelDefaults, ThemePanelValue } from "@evocaslab/ui";

// Demo-only: a detached element, so the demo page itself keeps its look. An app omits `root` (it defaults to <html>).
const stage = document.createElement("div");
// What an app feeds from its brand config.
const defaults: ThemePanelDefaults = { preset: "light", accent: "#1D4ED8", allowedPresets: THEME_PRESETS.map((preset) => preset.id) };
const choice = ref<ThemePanelValue>();
const summary = computed(() => (choice.value === undefined ? "nothing chosen yet" : JSON.stringify(choice.value)));
</script>

<template>
  <UiThemePanel v-model="choice" :defaults="defaults" storage-name="demo.theme-panel" :root="stage" style="max-width: 40rem" />
  <p role="status">Chosen: {{ summary }}</p>
</template>
