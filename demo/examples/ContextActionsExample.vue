<script setup lang="ts">
import { ref } from "vue";

import { UiClusterBadge, UiContextActions, type RowActionItem } from "@evocaslab/ui";

const last = ref("none");
const items: RowActionItem[] = [
  { key: "open", label: "Open", run: () => (last.value = "Open") },
  { key: "copy", label: "Copy link", run: () => (last.value = "Copy link") },
  { key: "archive", label: "Archive", disabled: true },
  { key: "delete", label: "Delete", destructive: true, run: () => (last.value = "Delete") },
];
</script>

<template>
  <!-- Right click, long press on touch, the context-menu key or Shift+F10 on the focused card; the ⋮ button always works -->
  <UiContextActions :items="items" label="Card actions" focusable>
    <p style="margin: 0; padding: 0.75rem 3rem 0.75rem 0.75rem; border: 1px solid currentColor">Card: right click, hold or press the menu key.</p>
  </UiContextActions>
  <p aria-live="polite">Last action: {{ last }}</p>

  <!-- A disabled wrapper: no menu and no browser-menu suppression -->
  <UiContextActions :items="items" disabled>
    <p data-demo-state="context-disabled" style="margin: 0; padding: 0.75rem; border: 1px dashed currentColor">Disabled: the browser menu stays.</p>
  </UiContextActions>

  <!-- Cluster badges: the number only, the sentence is the tooltip and the name -->
  <p style="display: flex; gap: 0.75rem; align-items: center">
    <UiClusterBadge :count="1" />
    <UiClusterBadge :count="7" locale="en" />
    <UiClusterBadge :count="250" />
    <UiClusterBadge :count="12" disabled data-demo-state="cluster-disabled" />
  </p>
</template>
