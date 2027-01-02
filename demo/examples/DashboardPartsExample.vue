<script setup lang="ts">
import { ref } from "vue";

import { UiBusyOverlay, UiSparkline, UiStatCard, UiSummaryChips } from "@evocaslab/ui";

import { demoData } from "../data";

const filter = ref<string | undefined>("failed");
const busy = ref(false);
// Orders per day; Wednesday has no data, which is a gap and not a zero.
const trend = [
  { label: "Monday", value: 8 },
  { label: "Tuesday", value: 11 },
  { label: "Wednesday", value: null },
  { label: "Thursday", value: 9 },
  { label: "Friday", value: 14 },
];
// Failed 3, Waiting 7, Done 120 from the demo's data.
const items = demoData.stats;
function save(): void {
  busy.value = true;
  setTimeout(() => {
    busy.value = false;
  }, 1200);
}
</script>

<template>
  <div style="display: grid; gap: 1rem; max-width: 32rem">
    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr)); gap: 0.75rem">
      <UiStatCard label="Open orders" :value="12" note="since Monday" />
      <UiStatCard label="Revenue" value="4 210 €" />
      <UiStatCard label="Orders this week" :value="42">
        <template #caption><UiSparkline label="Orders per day, this week" :points="trend" /></template>
      </UiStatCard>
    </div>
    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr)); gap: 0.75rem">
      <UiStatCard variant="header" label="Open orders" :value="12" note="since Monday">
        <template #icon><span>#</span></template>
      </UiStatCard>
      <UiStatCard variant="header" label="Failed" :value="3" attention note="needs a look">
        <template #icon><span>!</span></template>
      </UiStatCard>
    </div>
    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr)); gap: 0.75rem">
      <UiStatCard
        v-for="item in items"
        :key="item.key"
        :label="item.label"
        :value="item.count"
        note="filter the list"
        :pressed="filter === item.key"
        @click="filter = filter === item.key ? undefined : item.key"
      />
      <UiStatCard label="All orders" :value="130" note="open the list" href="#orders" />
    </div>
    <UiSummaryChips v-model="filter" :items="items" label="Filter by status" />
    <p role="status">Filter: {{ filter ?? "none" }}</p>
    <UiBusyOverlay :busy="busy">
      <p>A region that works.</p>
      <button type="button" class="ui-btn" @click="save">Save</button>
    </UiBusyOverlay>
  </div>
</template>
