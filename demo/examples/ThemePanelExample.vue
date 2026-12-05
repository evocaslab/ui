<script setup lang="ts">
import { ref } from "vue";

import { applyThemeTokens, DEFAULT_THEME_ACCENTS, DEFAULT_THEME_PRESETS, UiThemePanel } from "@evocaslab/ui";
import type { ThemePanelValue } from "@evocaslab/ui";

// Brand defaults come from the app's own config (here written out): which presets it allows, its default and accent.
const value = ref<ThemePanelValue>({ mode: "system", preset: "light", accent: "#A85F00" });

// Demo-only: a detached element, so the demo page keeps its look. An app omits `root` (it defaults to <html>).
const stage = document.createElement("div");
function apply(next: ThemePanelValue): void {
  value.value = next;
  applyThemeTokens(next, DEFAULT_THEME_PRESETS, stage);
}
</script>

<template>
  <UiThemePanel
    :model-value="value"
    :presets="DEFAULT_THEME_PRESETS"
    :accents="DEFAULT_THEME_ACCENTS"
    default-preset="light"
    default-accent="#A85F00"
    default-mode="system"
    @update:model-value="apply"
  />
  <p>Value: {{ JSON.stringify(value) }}</p>
</template>
