<script setup lang="ts">
import "./themePanel.css";

/**
 * Internal: the title of a closed section of the compact theme panel with its current choice (words, and decorative
 * colour dots). Used by `UiThemePanel`; not exported.
 */
withDefaults(defineProps<{ title: string; state: string; dots?: readonly string[] }>(), { dots: () => [] });
</script>

<template>
  <span class="ui-theme-panel__fold-title">
    <span>{{ title }}</span>
    {{ " " }}
    <span class="ui-theme-panel__fold-state">
      <span v-if="dots.length > 0" class="ui-theme-panel__dots" aria-hidden="true">
        <span v-for="(dot, index) in dots" :key="index" class="ui-theme-panel__dot" :style="{ '--ui-dot': dot }" />
      </span>
      <span class="ui-theme-panel__name">{{ state }}</span>
    </span>
  </span>
</template>
