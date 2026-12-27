<script setup lang="ts">
import { computed, ref } from "vue";

import { UiCheckboxField } from "@evocaslab/ui";

const terms = ref(false);
const sent = ref(false);
const digest = ref(true);
const days = ["Monday", "Wednesday", "Friday"];
const picked = ref<string[]>(["Monday"]);
const all = computed(() => picked.value.length === days.length);
const some = computed(() => picked.value.length > 0 && !all.value);
function pickAll(on: boolean): void {
  picked.value = on ? [...days] : [];
}
</script>

<template>
  <form style="display: grid; gap: 0.5rem; max-width: 28rem" data-demo-state="checkbox-form" novalidate @submit.prevent="sent = true">
    <UiCheckboxField v-model="terms" label="I accept the terms" required :error="sent && !terms ? 'Accept the terms to continue' : undefined">
      <template #label>I accept the <a href="#/checkbox-field">terms</a></template>
    </UiCheckboxField>
    <UiCheckboxField v-model="digest" variant="switch" label="Weekly digest" hint="Applies at once." help="One summary on Monday with what changed." />
    <fieldset style="border: 0; margin: 0; padding: 0">
      <legend>Days</legend>
      <UiCheckboxField :model-value="all" :indeterminate="some" label="Every day listed" @update:model-value="pickAll" />
      <UiCheckboxField v-for="day in days" :key="day" v-model="picked" :value="day" :label="day" />
    </fieldset>
    <UiCheckboxField :model-value="true" variant="switch" label="Managed by your organisation" disabled />
    <div><button type="submit">Continue</button></div>
    <p role="status">{{ picked.join(", ") || "No day" }}</p>
  </form>
</template>
