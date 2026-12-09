<script setup lang="ts">
import { ref, watch } from "vue";

import { readChoice, writeChoice } from "@evocaslab/ui";

// The app's own prefix keeps two apps on one origin apart; localStorage is never touched directly.
const options = { prefix: "demo.choice." };
const pageSizes = [10, 25, 50] as const;
const pageSize = ref<number>(readChoice("pageSize", pageSizes, { fallback: 25, ...options }));

watch(pageSize, (size) => { writeChoice("pageSize", size, options); });
</script>

<template>
  <label>
    Rows per page
    <select v-model.number="pageSize">
      <option v-for="size in pageSizes" :key="size" :value="size">{{ size }}</option>
    </select>
  </label>
  <p>Reload the page: the choice is still {{ pageSize }}. In a private window it lasts until the tab closes.</p>
</template>
