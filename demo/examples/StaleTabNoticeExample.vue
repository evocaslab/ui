<script setup lang="ts">
import { ref } from "vue";

import { UiStaleTabNotice } from "@evocaslab/ui";

const stale = ref(true);
const refreshed = ref(0);

function refresh(): void {
  refreshed.value += 1;
  stale.value = false;
}
</script>

<template>
  <div style="display: grid; gap: 0.75rem">
    <UiStaleTabNotice data-demo-state="stale-shown":stale="stale" @refresh="refresh" />
    <p>Refreshed {{ refreshed }} times.</p>
    <button type="button" class="ui-btn" :disabled="stale" @click="stale = true">Simulate a newer version on the server</button>
  </div>
</template>
