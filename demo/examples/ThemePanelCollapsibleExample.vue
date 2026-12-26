<script setup lang="ts">
import { THEME_PRESETS, UiThemePanel } from "@evocaslab/ui";
import type { ThemePanelDefaults } from "@evocaslab/ui";

// Demo-only: a detached element, so the demo page itself keeps its look. An app omits `root` (it defaults to <html>).
const stage = document.createElement("div");
const defaults: ThemePanelDefaults = { preset: "light", accent: "#1D4ED8", allowedPresets: THEME_PRESETS.map((preset) => preset.id) };
</script>

<template>
  <UiThemePanel compact collapsible :defaults="defaults" :text="{ title: 'Look of the reader' }" storage-name="demo.theme-panel-collapsible" :root="stage" style="max-width: 24rem" />
</template>
