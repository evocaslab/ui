<script setup lang="ts">
import { ref } from "vue";

import { UiLoadSection, usePageLoad, useSectionLoad, type SectionLoadState } from "@evocaslab/ui";

interface Item {
  id: string;
  name: string;
}

const currentKey = ref("b");
const data = ref<Item | undefined>({ id: "a", name: "Previous item" });
const seed = ref<Item | undefined>(undefined);
const error = ref<string | null>(null);
const isPending = ref(false);
const isFetching = ref(true);
const isPlaceholderData = ref(true);

const section = useSectionLoad({ data, error, isPending, isFetching, isPlaceholderData }, currentKey, {
  seed,
  keyOf: (item) => item.id,
});
const page = usePageLoad([section]);

function show(state: SectionLoadState | "refresh-error"): void {
  error.value = null;
  seed.value = undefined;
  isPending.value = false;
  isFetching.value = false;
  isPlaceholderData.value = false;

  if (state === "fresh") {
    currentKey.value = "b";
    data.value = { id: "b", name: "Current item" };
  } else if (state === "seed") {
    currentKey.value = "b";
    data.value = undefined;
    seed.value = { id: "b", name: "Current item (summary)" };
    isFetching.value = true;
  } else if (state === "previous") {
    currentKey.value = "b";
    data.value = { id: "a", name: "Previous item" };
    isFetching.value = true;
    isPlaceholderData.value = true;
  } else if (state === "pending") {
    currentKey.value = "b";
    data.value = undefined;
    isPending.value = true;
  } else if (state === "failed") {
    currentKey.value = "b";
    data.value = undefined;
    error.value = "The server did not answer.";
  } else {
    currentKey.value = "b";
    data.value = { id: "b", name: "Current item" };
    error.value = "Could not refresh just now.";
  }
}
</script>

<template>
  <p style="display: flex; flex-wrap: wrap; gap: 0.5rem">
    <button type="button" class="ui-btn" @click="show('fresh')">Fresh</button>
    <button type="button" class="ui-btn" @click="show('seed')">Seed</button>
    <button type="button" class="ui-btn" @click="show('previous')">Previous</button>
    <button type="button" class="ui-btn" @click="show('pending')">Pending</button>
    <button type="button" class="ui-btn" @click="show('failed')">Failed</button>
    <button type="button" class="ui-btn" @click="show('refresh-error')">Refresh failed</button>
  </p>

  <p class="ui-load__state-note">
    State: <strong>{{ section.state.value }}</strong> · Writes allowed: <strong>{{ page.canWrite.value }}</strong>
  </p>

  <div data-demo-state="section-previous">
    <UiLoadSection :load="section" label="Details" testid="section-load" @retry="show('fresh')">
      <p>{{ section.data.value?.name ?? section.previousData.value?.name }}</p>
    </UiLoadSection>
  </div>

  <p>
    <button type="button" class="ui-btn" :disabled="!page.canWrite.value">Save changes</button>
  </p>
</template>
