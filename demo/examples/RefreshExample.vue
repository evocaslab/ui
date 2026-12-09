<script setup lang="ts">
import { ref } from "vue";

import { UiRefreshButton } from "@evocaslab/ui";

const loading = ref(false);
const refreshed = ref(0);
const updatedAt = ref(new Date());
function refresh(): void {
  loading.value = true;
  setTimeout(() => {
    refreshed.value += 1;
    updatedAt.value = new Date();
    loading.value = false;
  }, 600);
}
</script>

<template>
  <UiRefreshButton storage-key="demo" :loading="loading" :updated-at="updatedAt" refresh-on-visible @refresh="refresh" />
  <p aria-live="polite">Refreshed {{ refreshed }} times.</p>
</template>
