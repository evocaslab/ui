<script setup lang="ts">
import { provide } from "vue";

import { defineList, uiListConfigKey, UiListToolbar, UiListView, useClientList } from "@evocaslab/ui";

interface Ticket {
  id: string;
  title: string;
  status: string;
  team: string;
}

const statuses = [
  { value: "open", label: "Open" },
  { value: "waiting", label: "Waiting" },
  { value: "closed", label: "Closed" },
];
const teams = [
  { value: "web", label: "Web" },
  { value: "mobile", label: "Mobile" },
  { value: "data", label: "Data" },
];
const tickets: Ticket[] = Array.from({ length: 18 }, (_, index) => ({
  id: String(index + 1),
  title: `Ticket ${String(index + 1)}`,
  status: statuses[(index * 5) % 7 % statuses.length]?.value ?? "open",
  team: teams[index % 4 % teams.length]?.value ?? "web",
}));

// An app layout "Overview": one bar group per facet filter, counted by the engine (`list.facets`, the same counts as
// the filter panel). A bar is a button that sets its filter, so the overview filters the Table and Cards layouts too.
const definition = defineList<Ticket>({
  id: "demo.overview",
  rowId: (row) => row.id,
  views: [{ id: "overview", label: "Overview", icon: "▤" }],
  columns: [
    { key: "title", label: "Ticket", sortable: true, pinned: true },
    // Shown by label, filtered and counted by value (the facet options' values).
    { key: "status", label: "Status", value: (row) => statuses.find((s) => s.value === row.status)?.label ?? "", filterValue: (row) => row.status },
    { key: "team", label: "Team", value: (row) => teams.find((t) => t.value === row.team)?.label ?? "", filterValue: (row) => row.team },
  ],
  filters: [
    { key: "status", label: "Status", kind: "multi", facet: true, options: statuses },
    { key: "team", label: "Team", kind: "multi", facet: true, options: teams },
  ],
});
const list = useClientList(definition, tickets);
// Two lists on one page: each toolbar's search landmark needs its own name (axe `landmark-unique`).
provide(uiListConfigKey, { text: { groupFind: "Find tickets" } });
const groups = [
  { key: "status", label: "Status", options: statuses },
  { key: "team", label: "Team", options: teams },
];

const count = (key: string, value: string): number => list.facets.value[key]?.[value] ?? 0;
const widest = (key: string): number => Math.max(1, ...Object.values(list.facets.value[key] ?? {}));
const selected = (key: string, value: string): boolean => (list.query.filters[key] ?? []).includes(value);
function toggle(key: string, value: string): void {
  list.setFilter(key, selected(key, value) ? [] : [value]);
}
</script>

<template>
  <UiListToolbar :list="list" />
  <UiListView :list="list" label="Tickets">
    <template #view-overview>
      <div class="overview">
        <section v-for="group in groups" :key="group.key" :aria-labelledby="`overview-${group.key}`">
          <h4 :id="`overview-${group.key}`">{{ group.label }}</h4>
          <ul>
            <li v-for="option in group.options" :key="option.value">
              <button type="button" class="overview__bar" :aria-pressed="selected(group.key, option.value)" @click="toggle(group.key, option.value)">
                <span class="overview__label">{{ option.label }}: {{ count(group.key, option.value) }}</span>
                <span class="overview__fill" :style="{ inlineSize: `${String((100 * count(group.key, option.value)) / widest(group.key))}%` }" aria-hidden="true"></span>
              </button>
            </li>
          </ul>
        </section>
      </div>
    </template>
  </UiListView>
</template>

<style scoped>
.overview {
  display: grid;
  gap: 16px;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
}
.overview ul {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.overview__bar {
  display: grid;
  gap: 4px;
  inline-size: 100%;
  min-block-size: 44px;
  text-align: start;
}
.overview__bar[aria-pressed="true"] {
  outline: 2px solid currentcolor;
}
.overview__fill {
  display: block;
  block-size: 8px;
  border-radius: 4px;
  background: currentcolor;
}
</style>
