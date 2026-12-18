<script setup lang="ts">
import { computed, ref } from "vue";
import { UiMultiSelectField } from "@evocaslab/ui";

const allergens = [
  { value: "gluten", title: "Gluten" },
  { value: "milk", title: "Milk" },
  { value: "eggs", title: "Eggs" },
  { value: "nuts", title: "Tree nuts" },
  { value: "soy", title: "Soy (not tracked)", disabled: true },
];
const chosen = ref<string[]>(["gluten", "milk"]);
const days = ref<number[]>([]);
const error = computed(() => (days.value.length === 0 ? "Pick at least one day." : undefined));
</script>

<template>
  <form style="display: grid; gap: 1rem; max-width: 24rem" @submit.prevent>
    <UiMultiSelectField v-model="chosen" label="Allergens" :options="allergens" hint="Pick all that apply" />
    <UiMultiSelectField
      v-model="days"
      data-demo-state="multiselect-error"
      label="Delivery days"
      placeholder="No day yet"
      variant="filled"
      :options="[
        { value: 1, title: 'Monday' },
        { value: 3, title: 'Wednesday' },
        { value: 5, title: 'Friday' },
      ]"
      :error="error"
    />
    <UiMultiSelectField :model-value="['milk']" data-demo-state="multiselect-disabled" label="Locked" :options="allergens" disabled />
    <p role="status">{{ chosen.join(", ") || "none" }}; days {{ days.join(", ") || "none" }}</p>
  </form>
</template>
