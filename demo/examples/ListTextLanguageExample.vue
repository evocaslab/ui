<script setup lang="ts">
import { DEFAULT_LIST_TEXT, LIST_TEXT_RU, LIST_TEXT_UK, fmt, type ListText } from "@evocaslab/ui";
import { computed, ref } from "vue";

// An app picks one set at the root: `app.provide(uiListConfigKey, { text: LIST_TEXT_UK })`. Here a switch shows them.
const sets: Record<string, ListText> = { English: DEFAULT_LIST_TEXT, Українська: LIST_TEXT_UK, Русский: LIST_TEXT_RU };
const language = ref("Українська");
const text = computed(() => sets[language.value] ?? DEFAULT_LIST_TEXT);
</script>

<template>
  <label>
    Language
    <select v-model="language">
      <option v-for="name in Object.keys(sets)" :key="name" :value="name">{{ name }}</option>
    </select>
  </label>
  <ul>
    <li>{{ text.search }} · {{ text.filters }} · {{ text.columns }}</li>
    <li>{{ fmt(text.selected, { n: 3 }) }}</li>
    <li>{{ fmt(text.rowsShown, { n: 25, total: 140 }) }}</li>
  </ul>
</template>
