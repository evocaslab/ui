<script setup lang="ts">
import { computed, ref } from "vue";

import { UiSelectField } from "@evocaslab/ui";
import type { UiSelectOption } from "@evocaslab/ui";

const units: UiSelectOption[] = [
  { value: "g", title: "Grams" },
  { value: "ml", title: "Millilitres" },
  { value: "pcs", title: "Pieces" },
  { value: "kg", title: "Kilograms (not stocked)", disabled: true },
];
const unit = ref("");
const sort = ref("name");
const status = ref("");
const size = ref<number | "">(2);
const unitError = computed(() => (unit.value === "" ? "Pick a unit." : undefined));
</script>

<template>
  <form style="display: grid; gap: 1rem; max-width: 28rem" @submit.prevent>
    <UiSelectField data-demo-state="select-error" v-model="unit" label="Unit" :options="units" placeholder="Choose a unit" name="unit" required hint="How the amount is counted." :error="unitError" />
    <UiSelectField
      v-model="sort"
      label="Sort by"
      :options="[
        { value: 'name', title: 'Name' },
        { value: 'date', title: 'Date added' },
      ]"
      help="The order of the rows in the list."
    />
    <UiSelectField
      v-model="status"
      label="Status (filled variant)"
      variant="filled"
      placeholder="Any status"
      :options="[
        { value: 'open', title: 'Open' },
        { value: 'done', title: 'Done' },
      ]"
    />
    <UiSelectField
      v-model="size"
      label="Package size, a long label beside an end button (number values)"
      variant="filled"
      :options="[
        { value: 1, title: 'Small' },
        { value: 2, title: 'Medium' },
        { value: 10, title: 'Large' },
      ]"
    >
      <template #end><button type="button" class="ui-field__toggle" aria-label="Reset the size" @click="size = 1">×</button></template>
    </UiSelectField>
    <UiSelectField data-demo-state="select-disabled" model-value="name" label="Disabled" :options="[{ value: 'name', title: 'Name' }]" disabled />
    <p role="status">{{ unit || "no unit" }}, {{ sort }}, {{ status || "any status" }}, size {{ size }} ({{ typeof size }})</p>
  </form>
</template>
