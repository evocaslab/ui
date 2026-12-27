<script setup lang="ts">
import { ref } from "vue";

import { defineList, UiFiltersPanel, UiListToolbar, UiQuickFilters, UiSortChips, UiViewMenu, useList, type SortLevel } from "@evocaslab/ui";

interface Item {
  id: string;
  title: string;
  status: string;
}

const definition = defineList<Item>({
  id: "demo.toolbar",
  rowId: (row) => row.id,
  columns: [
    { key: "title", label: "Title", pinned: true, sortable: true },
    { key: "status", label: "Status", sortable: true },
  ],
  filters: [
    { key: "status", label: "Status", kind: "multi", facet: true, none: true, options: ["draft", "approved"].map((value) => ({ value, label: value })) },
    // Options from the server: a loader runs once, when the panel opens (or a URL value needs its label).
    { key: "owner", label: "Owner", kind: "select", options: async () => Promise.resolve([{ value: "ann", label: "Ann" }, { value: "bo", label: "Bo" }]) },
    { key: "title", label: "Title", kind: "text" },
    { key: "created", label: "Created", kind: "date-range" },
  ],
  // One-click chips above the table; pass their counts as `quickCounts` in the source.
  quickFilters: [{ key: "drafts", label: "Drafts", filters: { status: ["draft"] } }],
});

const list = useList(definition, { rows: ref<readonly Item[]>([]), total: ref(0), error: ref<unknown>(null) });
const levels = ref<SortLevel<"title" | "status">[]>([{ field: "title", desc: false }]);

// A long filter set: eight filters, four of them tucked away, so the chooser reads "More filters (4)".
const longDefinition = defineList<Item>({
  id: "demo.toolbar-long",
  rowId: (row) => row.id,
  columns: [{ key: "title", label: "Title", pinned: true, sortable: true }],
  filters: ["Status", "Owner", "Team", "Region", "Priority", "Label", "Created", "Updated"].map((label) => ({
    key: label.toLowerCase(),
    label,
    kind: "text" as const,
  })),
});
const longList = useList(longDefinition, { rows: ref<readonly Item[]>([]), total: ref(0), error: ref<unknown>(null) });
longList.prefs.filters = ["status", "owner", "team", "region"];
// One toolbar on the page (a second would repeat the "Find" landmark): this switch shows the long set in it.
const showLong = ref(false);
// The toolbar's smaller variants, again in the same toolbar: search and filters only, or views and layout in one menu.
const variant = ref<"full" | "plain" | "compact">("full");
</script>

<template>
  <p>
    <label>
      <input v-model="showLong" type="checkbox" />
      A long filter set: the chooser counts the filters that are tucked away
    </label>
  </p>
  <p>
    <label>
      Toolbar variant
      <select v-model="variant" data-variant style="max-width: 100%">
        <option value="full">All groups</option>
        <option value="plain">Search and filters only</option>
        <option value="compact">Compact: views and layout in one menu</option>
      </select>
    </label>
  </p>
  <UiListToolbar :key="variant" :list="showLong ? longList : list" :saved-views="variant !== 'plain'" :layout="variant !== 'plain'" :compact="variant === 'compact'">
    <template v-if="variant === 'full'" #order>
      <UiSortChips v-model="levels" :fields="['title', 'status']" :label="(field) => field" />
    </template>
  </UiListToolbar>

  <p>The two parts on their own, in a custom toolbar:</p>
  <div style="display: flex; flex-wrap: wrap; align-items: flex-start; gap: 0.5rem">
    <UiQuickFilters :list="list" />
    <UiFiltersPanel :list="list" :chips="false" />
    <UiViewMenu :list="list" />
  </div>
</template>
