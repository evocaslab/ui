<script setup lang="ts">
import { UiTabs, useTabQuery } from "@evocaslab/ui";
import type { UiTabItem } from "@evocaslab/ui";

const tabs: UiTabItem[] = [
  { id: "data", label: "Data", icon: "M3 3h18v4H3zm0 6h18v4H3zm0 6h18v4H3z" },
  { id: "history", label: "History", badge: "3" },
  { id: "files", label: "Files" },
];
// In an app this keeps the tab in the address as ?tab=history; here there is no router, so it is plain state.
const tab = useTabQuery(["data", "history", "files"] as const);
</script>

<template>
  <UiTabs v-model="tab" :tabs="tabs" label="Record sections" prefix="demo-tabs">
    <template #data><p>The record's fields.</p></template>
    <template #history><p>Who changed what, newest first.</p></template>
    <template #files><p>Attached files.</p></template>
  </UiTabs>
</template>
