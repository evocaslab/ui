<script setup lang="ts">
import { ref } from "vue";

import { UiErrorPage, UiOfflineBanner, useOnline } from "@evocaslab/ui";
import type { ErrorPageKind } from "@evocaslab/ui";

const kinds: ErrorPageKind[] = ["not-found", "offline", "error", "forbidden"];
const kind = ref<ErrorPageKind>("not-found");
const online = useOnline();
const forceOffline = ref(false);
const log = ref("");
</script>

<template>
  <div role="group" aria-label="Kind of page">
    <button v-for="k in kinds" :key="k" type="button" :aria-pressed="kind === k" @click="kind = k">{{ k }}</button>
  </div>
  <label><input v-model="forceOffline" type="checkbox" /> pretend to be offline</label>
  <p>The browser says: {{ online ? "online" : "offline" }}</p>
  <UiOfflineBanner :online="forceOffline ? false : undefined" />
  <UiErrorPage :kind="kind" @retry="log = 'retry'" @home="log = 'home'">
    <template #actions><a href="https://example.com/support">Contact support</a></template>
  </UiErrorPage>
  <p>{{ log }}</p>
</template>
