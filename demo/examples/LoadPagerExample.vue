<script setup lang="ts">
import { ref } from "vue";

import { UiListPager, UiLoadSection } from "@evocaslab/ui";

const pending = ref(false);
const error = ref("");
const page = ref(1);
const size = ref(10);

// A cursor API gives some rows and, while there are more, where the next ones start. Here the cursor is an index.
const events = ["Signed in", "Renamed a file", "Added a tag", "Shared a link", "Signed out", "Restored a file", "Removed a tag", "Signed in"];
const shown = ref(3);
</script>

<template>
  <p style="display: flex; flex-wrap: wrap; gap: 0.5rem">
    <button type="button" class="ui-btn" @click="((pending = true), (error = ''))">Pending</button>
    <button type="button" class="ui-btn" @click="((pending = false), (error = 'The server did not answer.'))">Error</button>
    <button type="button" class="ui-btn" @click="((pending = false), (error = ''))">Loaded</button>
  </p>
  <UiLoadSection :pending="pending" :error="error" label="Load tiles" testid="tiles" @retry="error = ''">
    <template #icon><span aria-hidden="true">⚠ </span></template>
    <p>The section's content.</p>
  </UiLoadSection>
  <UiListPager v-model:page="page" v-model:size="size" :total="95" :sizes="[10, 25, 50]" />
  <ul aria-label="Recent events">
    <li v-for="(event, i) in events.slice(0, shown)" :key="i">{{ event }}</li>
  </ul>
  <UiListPager mode="more" :shown="Math.min(shown, events.length)" :has-more="shown < events.length" @load-more="shown += 3" />
</template>
