<script setup lang="ts">
import { ref } from "vue";

import { UiListPager, UiLoadSection } from "@evocaslab/ui";

const pending = ref(false);
const error = ref("");
const page = ref(1);
const size = ref(10);
</script>

<template>
  <p>
    <button type="button" class="ui-btn" @click="((pending = true), (error = ''))">Pending</button>
    <button type="button" class="ui-btn" @click="((pending = false), (error = 'The server did not answer.'))">Error</button>
    <button type="button" class="ui-btn" @click="((pending = false), (error = ''))">Loaded</button>
  </p>
  <UiLoadSection :pending="pending" :error="error" label="Load tiles" testid="tiles" @retry="error = ''">
    <template #icon><span aria-hidden="true">⚠ </span></template>
    <p>The section's content.</p>
  </UiLoadSection>
  <UiListPager v-model:page="page" v-model:size="size" :total="95" :sizes="[10, 25, 50]" />
</template>
