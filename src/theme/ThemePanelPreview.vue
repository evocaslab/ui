<script setup lang="ts">
import { computed } from "vue";

import "./themePanel.css";
import type { ThemeColors } from "./themePanelState";
import type { ThemePanelText } from "./themePanelText";

/** Internal: the chosen colours on a sample, or on what the default slot brings. Used by `UiThemePanel`; not exported. */
const props = defineProps<{ colors: ThemeColors; text: ThemePanelText }>();

const style = computed(() => ({
  "--ui-pv-paper": props.colors.paper,
  "--ui-pv-surface": props.colors.surface,
  "--ui-pv-ink": props.colors.ink,
  "--ui-pv-muted": props.colors.muted,
  "--ui-pv-border": props.colors.border,
  "--ui-pv-accent": props.colors.accent,
  "--ui-pv-on-accent": props.colors.onAccent,
}));
</script>

<template>
  <div class="ui-theme-panel__preview" :style="style" role="group" :aria-label="text.preview">
    <slot>
      <p class="ui-theme-panel__sample">{{ text.previewSample }}</p>
      <p class="ui-theme-panel__muted">{{ text.preview }}</p>
      <span class="ui-theme-panel__fake">{{ text.previewButton }}</span>
    </slot>
  </div>
</template>
