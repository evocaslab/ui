<script setup lang="ts">
import { ref } from "vue";
import { UiSlideDeck } from "@evocaslab/ui";

const titles = ["Welcome", "Lists", "Forms", "Done"];
const index = ref(0);
const pressed = ref(false);
</script>

<template>
  <UiSlideDeck v-model="index" label="What's new" :slides="titles" @longpress="pressed = true">
    <template #slide="{ title, index: n }">
      <h3 data-demo-state="slide-title">{{ title }}</h3>
      <p>Slide {{ n + 1 }}. Swipe, tap the left or right third, use the arrow keys, or press a dot.</p>
    </template>
  </UiSlideDeck>
  <p>Slide in view: {{ index + 1 }}. <span v-if="pressed">Long press seen.</span></p>
</template>
