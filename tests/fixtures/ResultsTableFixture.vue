<script setup lang="ts">
// Consumer fixture for tests/consumers.test.ts: written like the desktop app's `features/results/ResultsTable.vue`
// (formatted columns, the page sorts on `sort`, a `#cell-n` slot adds a badge). An SFC, because the generic row type of
// `UiDataTable` is inferred from a template, the way the app uses it.
import { computed, ref } from "vue";

import { type DataTableColumn, UiDataTable } from "../../src/index";

export interface Cell {
  rate: number;
  strict: boolean;
  mean: number;
  n: number;
  lowN: boolean;
}

const props = defineProps<{ rows: readonly Cell[] }>();

const sort = ref<{ key: string; desc: boolean } | null>(null);
const columns: DataTableColumn<Cell>[] = [
  { key: "rate", label: "Rate", align: "end", sortable: true, value: (r) => r.rate.toFixed(2) },
  { key: "strict", label: "Mode", sortable: true, value: (r) => (r.strict ? "strict" : "loose") },
  { key: "mean", label: "Mean", align: "end", sortable: true, value: (r) => r.mean.toFixed(2) },
  { key: "n", label: "Runs", align: "end" },
];
const sorted = computed(() => {
  const s = sort.value;
  if (s === null) return props.rows;
  const val = (r: Cell): number => (s.key === "strict" ? Number(r.strict) : s.key === "rate" ? r.rate : r.mean);
  return [...props.rows].sort((a, b) => (val(a) - val(b)) * (s.desc ? -1 : 1));
});
const keyOf = (r: Cell): string => `${String(r.rate)}|${String(r.strict)}`;

function onSort(key: string): void {
  sort.value = sort.value?.key === key ? { key, desc: !sort.value.desc } : { key, desc: false };
}
</script>

<template>
  <section aria-label="Results">
    <UiDataTable :columns="columns" :rows="sorted" :row-key="keyOf" :sort="sort" caption="Results" @sort="onSort">
      <template #cell-n="{ row }">
        {{ row.n }}
        <span v-if="row.lowN" data-testid="low-n-badge">few runs</span>
      </template>
    </UiDataTable>
  </section>
</template>
