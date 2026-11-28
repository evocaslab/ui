<script setup lang="ts">
import { computed, ref } from "vue";

import { activeFilters, defineList, emptyQuery, UiListDashboard, UiListState, UiListWidget } from "@evocaslab/ui";

const definition = defineList<{ id: string }>({
  id: "demo.dashboard",
  rowId: (row) => row.id,
  columns: [{ key: "id", label: "Id" }],
  filters: [{ key: "team", label: "Team", kind: "select", options: [{ value: "a", label: "Team A" }, { value: "b", label: "Team B" }] }],
});
const team = ref("");
const query = computed(() => ({ ...emptyQuery(definition), filters: team.value === "" ? {} : { team: [team.value] } }));
const active = computed(() => activeFilters(definition, query.value));
const counts: Record<string, number> = { "": 12, a: 7, b: 5 };
</script>

<template>
  <label>
    Team
    <select v-model="team">
      <option value="">All</option>
      <option value="a">Team A</option>
      <option value="b">Team B</option>
    </select>
  </label>
  <UiListDashboard label="Overview">
    <UiListWidget title="Open items" :active="active">{{ counts[team] }}</UiListWidget>
    <UiListWidget title="Late items" :active="active">{{ Math.floor((counts[team] ?? 0) / 3) }}</UiListWidget>
    <UiListWidget title="Broken source" status="error" />
  </UiListDashboard>
  <UiListState status="empty" />
</template>
