<script setup lang="ts">
import { ref } from "vue";

import { UiListSkeleton, UiLogoLoader } from "@evocaslab/ui";

const view = ref<"table" | "cards" | "board">("table");
</script>

<template>
  <UiLogoLoader label="Loading the report" size="3.5rem">
    <!-- The app's own logo goes here; this stand-in is a plain SVG. -->
    <svg viewBox="0 0 40 40" role="img" aria-label="Logo"><rect x="4" y="4" width="32" height="32" rx="8" fill="currentColor" /></svg>
  </UiLogoLoader>
  <div role="group" aria-label="Skeleton shape">
    <button v-for="mode in ['table', 'cards', 'board'] as const" :key="mode" type="button" :aria-pressed="view === mode" @click="view = mode">{{ mode }}</button>
  </div>
  <UiListSkeleton :view="view" />
</template>
