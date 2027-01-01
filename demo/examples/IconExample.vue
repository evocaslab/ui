<script setup lang="ts">
import { UiIcon } from "@evocaslab/ui";

// An app keeps its own set and gives a path, or provides the set once: app.provide(uiIconSetKey, ICONS) and `name`.
const ICONS = { copy: "M8 8h12v12H8z M4 16V4h12", check: "M20 6 9 17l-5-5" };
</script>

<template>
  <p><UiIcon :path="ICONS.copy" /> Beside a text the icon is decorative.</p>
  <p>Alone it needs a name: <UiIcon :path="ICONS.check" label="Done" size="2rem" :stroke="1.5" /></p>
</template>
