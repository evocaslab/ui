<script setup lang="ts">
import { computed, ref } from "vue";

import {
  UiColumnsMenu,
  UiDataTable,
  UiLayoutToggle,
  UiLazySection,
  UiRowActions,
  UiSortChips,
  type SortLevel,
} from "@evocaslab/ui";

// People (id, name, role, age) from the demo's data: Alex Kim, Sam Lee, Robin Ode.
import { demoData, type DemoPerson as Person } from "../data";

const people = demoData.people;
const defs = [
  { key: "name", label: "Name", locked: true },
  { key: "role", label: "Role" },
  { key: "age", label: "Age" },
];
const visible = ref(["name", "role", "age"]);
const layout = ref<"cards" | "table">("table");
// Two levels, so the order marks and the "earlier" / "later" buttons show.
const sort = ref<SortLevel<"name" | "role" | "age">[]>([
  { field: "role", desc: false },
  { field: "name", desc: false },
]);
const opened = ref("");
// The app owns the selection: the row keys of the checked rows.
const picked = ref<string[]>([]);

// The menu's model is the shown keys in the user's order: the table follows it.
const columns = computed(() => visible.value.flatMap((key) => defs.filter((column) => column.key === key)).map((column) => ({ ...column, sortable: true })));
const rows = computed(() =>
  [...people].sort((a, b) => {
    for (const level of sort.value) {
      const left = a[level.field];
      const right = b[level.field];
      const order = left < right ? -1 : left > right ? 1 : 0;
      if (order !== 0) return level.desc ? -order : order;
    }
    return 0;
  }),
);
const current = computed(() => (sort.value[0] ? { key: sort.value[0].field, desc: sort.value[0].desc } : null));

function sortBy(key: string): void {
  sort.value = [{ field: key as "name" | "role" | "age", desc: current.value?.key === key && !current.value.desc }];
}
function actionsOf(person: Person) {
  return [
    { key: "open", label: "Open", tooltip: `Open ${person.name}`, run: () => (opened.value = person.name) },
    { key: "docs", label: "Docs", tooltip: `Docs for ${person.name}`, href: "https://example.com/" },
  ];
}
</script>

<template>
  <div style="display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center">
    <UiLayoutToggle v-model="layout" />
    <UiColumnsMenu v-model="visible" :columns="defs" @reset="visible = ['name', 'role', 'age']" />
    <UiSortChips v-model="sort" :fields="['name', 'role', 'age']" :label="(field) => field" />
  </div>
  <UiDataTable
    v-if="layout === 'table'"
    caption="People"
    :columns="columns"
    :rows="rows"
    :row-key="(person) => person.id"
    clickable
    selectable
    v-model:selected="picked"
    :sort="current"
    @sort="sortBy"
    @row-click="(person) => (opened = person.name)"
  >
    <template #actions="{ row }"><UiRowActions :actions="actionsOf(row)" menu-label="Actions" /></template>
  </UiDataTable>
  <ul v-else>
    <li v-for="person in rows" :key="person.id">{{ person.name }} ({{ person.role }})</li>
  </ul>
  <p role="status">{{ opened === "" ? "" : `Opened ${opened}` }}</p>
  <UiLazySection :height="80"><p>Rendered when the section nears the viewport.</p></UiLazySection>
</template>
