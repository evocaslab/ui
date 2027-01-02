<script setup lang="ts">
import { ref } from "vue";

import { UiDashboard, UiPageBlock, UiStatCard, type DashboardDefinition, type DashboardLayout } from "@evocaslab/ui";

const definition: DashboardDefinition = {
  id: "demo",
  widgets: [
    { id: "open", title: "Open orders", kind: "figure", sizes: ["s", "m"], size: "s" },
    { id: "late", title: "Late deliveries", kind: "figure", sizes: ["s", "m"], size: "s" },
    { id: "notes", title: "Notes", kind: "block", sizes: ["m", "l", "full"], size: "full" },
  ],
};
// A fixed layout (the editable dashboard is DashboardEditExample). What a person saved: another order, and a widget
// this version of the app no longer has.
const saved: DashboardLayout = {
  v: 1,
  items: [
    { id: "notes", size: "full" },
    { id: "late", size: "m" },
    { id: "open", size: "m" },
    { id: "removed-widget", size: "s" },
  ],
};
const mine = ref(false);
</script>

<template>
  <div style="display: grid; gap: 1rem">
    <button type="button" class="ui-btn" style="justify-self: start" :aria-pressed="mine" @click="mine = !mine">Saved layout</button>
    <UiDashboard :definition="definition" :layout="mine ? saved : undefined" label="Shop overview">
      <template #open><UiStatCard label="Open orders" :value="18" note="3 waiting to pack" /></template>
      <template #late><UiStatCard label="Late deliveries" :value="2" note="over 48 hours" /></template>
      <template #notes><UiPageBlock title="Notes">The delivery van is back on Monday.</UiPageBlock></template>
    </UiDashboard>
  </div>
</template>
