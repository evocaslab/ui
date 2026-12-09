<script setup lang="ts">
import { DEFAULT_LIST_TEXT, fmt, uiListConfigKey, useListText } from "@evocaslab/ui";
import { defineComponent, h, provide } from "vue";

// An app provides its translations once, at the root: `app.provide(uiListConfigKey, ...)`. Here this component does
// it for its children: `inject` reads the parent's provides, so `useListText()` runs in a child (a list component).
provide(uiListConfigKey, { text: { selected: "Вибрано {n}" } });
const SelectedCount = defineComponent(() => {
  const text = useListText();
  return () => h("span", fmt(text.selected, { n: 3 }));
});
</script>

<template>
  <p><SelectedCount /> (default: {{ fmt(DEFAULT_LIST_TEXT.selected, { n: 3 }) }})</p>
</template>
