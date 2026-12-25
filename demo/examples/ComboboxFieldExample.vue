<script setup lang="ts">
import { ref } from "vue";

import { UiComboboxField } from "@evocaslab/ui";
import type { UiSelectOption } from "@evocaslab/ui";

const countries: UiSelectOption[] = [
  { value: "at", title: "Austria" },
  { value: "be", title: "Belgium" },
  { value: "cz", title: "Czechia" },
  { value: "dk", title: "Denmark" },
  { value: "ee", title: "Estonia" },
  { value: "fi", title: "Finland" },
  { value: "de", title: "Germany" },
  { value: "is", title: "Iceland (not served)", disabled: true },
  { value: "lv", title: "Latvia" },
  { value: "lt", title: "Lithuania" },
  { value: "pl", title: "Poland" },
  { value: "ua", title: "Ukraine" },
];
const country = ref("");
const second = ref("ua");
</script>

<template>
  <form style="display: grid; gap: 1rem; max-width: 28rem" @submit.prevent>
    <UiComboboxField v-model="country" class="ui-reserve-errors" label="Country" :options="countries" placeholder="Type to search" name="country" hint="Where the order goes." />
    <UiComboboxField v-model="second" label="Country (filled variant)" variant="filled" :options="countries" />
    <UiComboboxField data-demo-state="combobox-error" model-value="" label="Billing country" :options="countries" error="Pick a country." />
    <UiComboboxField data-demo-state="combobox-disabled" model-value="ua" label="Country of the company" :options="countries" disabled />
    <p role="status">{{ country || "no country" }}, {{ second || "no country" }}</p>
  </form>
</template>
