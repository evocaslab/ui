<script setup lang="ts">
import { ref } from "vue";
import { UiTabs } from "@evocaslab/ui";
import type { UiTabItem } from "@evocaslab/ui";

const tabs: UiTabItem[] = [
  { id: "summary", label: "Summary" },
  { id: "log", label: "Log" },
];
const tab = ref("summary");
</script>

<template>
  <!-- `busy` marks the selected panel aria-busy while the app loads its content. -->
  <div data-demo-state="tabs-busy">
    <UiTabs v-model="tab" :tabs="tabs" label="Sections still loading" prefix="demo-tabs-busy" busy>
      <p>Loading this section. The panel is marked busy until the content arrives.</p>
    </UiTabs>
  </div>
</template>
