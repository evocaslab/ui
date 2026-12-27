<script setup lang="ts">
import { ref } from "vue";

import { UiSortChips, type SortLevel } from "@evocaslab/ui";

const levels = ref<SortLevel<"name" | "age">[]>([{ field: "name", desc: false }]);
</script>

<template>
  <!-- While the rows load, the app disables the chips. -->
  <div data-demo-state="sort-disabled">
    <UiSortChips v-model="levels" :fields="['name', 'age']" :label="(field) => field" disabled />
  </div>
</template>
