<script setup lang="ts">
import { ref } from "vue";

import { UiActionButton, UiConfirmDialog, UiCopyButton, UiRefreshButton, UiStatCard } from "@evocaslab/ui";

import BlocksSample from "./brand/BlocksSample.vue";

// The home page's showcase: real library blocks, as they come.
const confirming = ref(false);
const loading = ref(false);
function refresh(): void {
  loading.value = true;
  window.setTimeout(() => (loading.value = false), 600);
}
</script>

<template>
  <div class="showcase">
    <div class="tile">
      <h3 class="text-title-medium">A settings form</h3>
      <BlocksSample />
    </div>
    <div class="tile">
      <h3 class="text-title-medium">Numbers and actions</h3>
      <div class="stats">
        <UiStatCard label="Open orders" :value="12" note="since Monday" />
        <UiStatCard label="Revenue" value="4 210 €" />
      </div>
      <div class="buttons">
        <UiActionButton icon="add" variant="primary">New order</UiActionButton>
        <UiActionButton icon="delete" variant="danger" @click="confirming = true">Delete</UiActionButton>
        <UiRefreshButton storage-key="demo.home.refresh.v1" label="Refresh" :loading="loading" @refresh="refresh" />
        <UiCopyButton value="ORD-1042" label="order number" text="Copy number" />
      </div>
      <UiConfirmDialog v-model="confirming" title="Delete order ORD-1042?" message="This only closes the dialog here." destructive @confirm="confirming = false" />
    </div>
  </div>
</template>

<style scoped>
.showcase {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr));
  gap: 1rem;
}
.tile {
  display: grid;
  align-content: start;
  gap: 0.75rem;
  min-width: 0;
  padding: 1.25rem;
  border: 1px solid color-mix(in srgb, currentColor 20%, transparent);
  border-radius: 12px;
}
.tile h3 {
  margin: 0;
}
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
  gap: 0.75rem;
}
.buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
</style>
