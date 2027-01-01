<script setup lang="ts">
import { ref } from "vue";

import { UiComboboxField } from "@evocaslab/ui";
import type { UiComboboxSearch, UiSelectOption } from "@evocaslab/ui";

const PEOPLE: UiSelectOption<number>[] = [
  { value: 1, title: "Ada Novak" },
  { value: 2, title: "Bohdan Kovalenko" },
  { value: 3, title: "Clara Jensen" },
  { value: 4, title: "Dmytro Shevchenko" },
  { value: 5, title: "Emma Novotna" },
];
// A stand-in for the app's own endpoint; a real one passes `signal` to fetch.
const findPeople: UiComboboxSearch<number> = async (query, _signal) => {
  if (query.toLowerCase() === "fail") throw new Error("offline");
  return PEOPLE.filter((person) => person.title.toLowerCase().includes(query.toLowerCase()));
};

const owner = ref<number | "">(2);
// The title of a value the page loads with: the field cannot know it before a search.
const known: UiSelectOption<number>[] = [{ value: 2, title: "Bohdan Kovalenko" }];
</script>

<template>
  <div style="display: grid; gap: 0.75rem; max-width: 28rem" data-demo-state="combobox-search">
    <UiComboboxField v-model="owner" label="Owner" :options="known" :search="findPeople" clearable hint="Try “nov”; “fail” shows the error." />
    <p>{{ owner === "" ? "No owner." : `Owner: person ${owner}` }}</p>
  </div>
</template>
