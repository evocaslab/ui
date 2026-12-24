<script setup lang="ts">
import { ref } from "vue";

import { UiBanner, UiTabs, UiTextField } from "@evocaslab/ui";

// Plain library blocks with no colour of their own: whatever kit surrounds them, they take it.
const tabs = [
  { id: "profile", label: "Profile" },
  { id: "billing", label: "Billing" },
];
const tab = ref("profile");
const name = ref("Ada Lovelace");
const saved = ref(true);
</script>

<template>
  <div class="blocks">
    <UiTabs v-model="tab" :tabs="tabs" label="Settings sections" prefix="sample" :panels="false" />
    <div :id="`sample-panel-${tab}`" role="tabpanel" :aria-labelledby="`sample-tab-${tab}`" class="panel">
      <UiTextField v-model="name" :label="tab === 'profile' ? 'Display name' : 'Name on the invoice'" />
      <div class="buttons">
        <button type="button" class="ui-btn primary" @click="saved = true">Save</button>
        <button type="button" class="ui-btn" @click="saved = false">Discard</button>
      </div>
    </div>
    <UiBanner v-if="saved" tone="success">Your changes are saved.</UiBanner>
    <UiBanner v-else tone="warning">Changes discarded.</UiBanner>
  </div>
</template>

<style scoped>
.blocks,
.panel {
  display: grid;
  gap: 0.75rem;
}
.buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.primary {
  border-color: var(--ui-primary, rgb(var(--v-theme-primary)));
  background: var(--ui-primary, rgb(var(--v-theme-primary)));
  color: var(--ui-on-primary, rgb(var(--v-theme-on-primary)));
}
.primary:hover {
  background: color-mix(in srgb, var(--ui-primary, rgb(var(--v-theme-primary))) 85%, currentColor);
}
</style>
