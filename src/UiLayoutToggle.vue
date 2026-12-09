<script setup lang="ts">
import "./lists/lists.css";
import { useListText } from "./lists/listText";

/** The cards / table switch of a list screen as a group of toggle buttons; `v-model` is `"cards"` or `"table"`. */
const layout = defineModel<"cards" | "table">({ required: true });
const text = useListText();
</script>

<template>
  <div class="ui-layout-toggle" role="group" :aria-label="text.layout">
    <button type="button" class="ui-list__btn" :aria-pressed="layout === 'cards'" @click="layout = 'cards'">{{ text.viewCards }}</button>
    <button type="button" class="ui-list__btn" :aria-pressed="layout === 'table'" @click="layout = 'table'">{{ text.viewTable }}</button>
  </div>
</template>
