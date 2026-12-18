<script setup lang="ts">
import { ref } from "vue";
import { UiHotkeyHelp } from "@evocaslab/ui";

const open = ref(false);
const rows = [
  { keys: "J, K", text: "Next or previous row" },
  { keys: "Enter", text: "Open the row" },
  { keys: "?", text: "This list" },
];
</script>

<template>
  <div style="position: relative; min-height: 14rem">
    <button type="button" @click="open = true">Show the keys</button>
    <UiHotkeyHelp v-model:open="open" :rows="rows" />
  </div>
</template>
