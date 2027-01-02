<script setup lang="ts" generic="T">
import { computed, ref, useTemplateRef, watchEffect } from "vue";

import "./lists/lists.css";
import { fmt, useListText } from "./lists/listText";
import { useRovingRowControls } from "./lists/useRovingGroup";

/**
 * A generic data table: a real `<table>` with `columns`, `rows` and a stable `rowKey`. `#cell-<key>` replaces a cell,
 * `#actions` adds a last column, `#empty` fills the empty table. A `sortable` column has a header button that emits
 * `sort` (the page sorts; `sort` shows the current key and direction via `aria-sort`). With `clickable` a row emits
 * `rowClick` on click and on Enter or Space while the row has focus (it is a tab stop), but not for clicks on the
 * buttons and links inside it. `selectable` adds a first column of checkboxes (one per row, named "Select <first cell>"
 * or `rowLabel(row)`, and a header checkbox for the rows shown, indeterminate when some are selected); the app owns the
 * selection as `v-model:selected` (a list of row keys) and shows the bulk actions, e.g. with `UiSelectionBar`.
 */
export interface DataTableColumn<Row> {
  key: string;
  label: string;
  /** The cell text; defaults to `String(row[key])`. */
  value?: (row: Row) => string;
  align?: "start" | "end";
  sortable?: boolean;
}

const props = defineProps<{
  columns: readonly DataTableColumn<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string;
  /** Names the table for screen readers; shown above it. */
  caption?: string;
  clickable?: boolean;
  rowClass?: (row: T) => string | undefined;
  sort?: { key: string; desc: boolean } | null;
  /** A first column of checkboxes; pair with `v-model:selected`. */
  selectable?: boolean;
  selected?: readonly string[];
  /** Names a row in its checkbox label; defaults to the first column's text. */
  rowLabel?: (row: T) => string;
}>();
const emit = defineEmits<{ rowClick: [row: T]; sort: [key: string]; "update:selected": [keys: string[]] }>();
const text = useListText();
const root = useTemplateRef<HTMLElement>("root");
// A relative time in every row shares one roving Tab stop instead of stopping on every row.
useRovingRowControls(root, { rowSelector: "table tbody tr", containerSelector: ".ui-datatable", itemSelector: "time.ui-time" });

function cell(column: DataTableColumn<T>, row: T): string {
  if (column.value !== undefined) return column.value(row);
  const value = (row as Record<string, unknown>)[column.key]; // reason: columns name row fields by key
  return value === undefined || value === null ? "" : String(value);
}
const chosen = computed(() => new Set(props.selected ?? []));
const shownKeys = computed(() => props.rows.map((row) => props.rowKey(row)));
const checkedCount = computed(() => shownKeys.value.filter((key) => chosen.value.has(key)).length);
const allChecked = computed(() => shownKeys.value.length > 0 && checkedCount.value === shownKeys.value.length);
const head = ref<HTMLInputElement>();
// `indeterminate` is a DOM property only; "post" runs after the first render has created the checkbox.
watchEffect(
  () => {
    if (head.value) head.value.indeterminate = checkedCount.value > 0 && !allChecked.value;
  },
  { flush: "post" },
);
function nameOf(row: T): string {
  const first = props.columns[0];
  return props.rowLabel?.(row) ?? (first === undefined ? props.rowKey(row) : cell(first, row));
}
function toggleRow(row: T): void {
  const key = props.rowKey(row);
  const next = new Set(chosen.value);
  if (!next.delete(key)) next.add(key);
  emit("update:selected", [...next]);
}
function toggleAll(): void {
  const next = new Set(chosen.value);
  for (const key of shownKeys.value) if (allChecked.value) next.delete(key); else next.add(key);
  emit("update:selected", [...next]);
}
function ariaSort(column: DataTableColumn<T>): "ascending" | "descending" | "none" | undefined {
  if (column.sortable !== true) return undefined;
  if (props.sort?.key !== column.key) return "none";
  return props.sort.desc ? "descending" : "ascending";
}
function open(event: Event, row: T): void {
  if (props.clickable !== true) return;
  const target = event.target as HTMLElement; // reason: DOM event targets are elements here
  if (event.type === "click" && target.closest("a, button, input, select, textarea, label, summary") !== null) return;
  if (event.type === "keydown" && event.target !== event.currentTarget) return;
  event.preventDefault();
  emit("rowClick", row);
}
</script>

<template>
  <div ref="root" class="ui-datatable">
    <table>
      <caption v-if="caption" class="ui-datatable__caption">{{ caption }}</caption>
      <thead>
        <tr>
          <th v-if="selectable" scope="col" class="ui-datatable__check">
            <input ref="head" type="checkbox" :aria-label="text.selectPage" :checked="allChecked" :disabled="rows.length === 0" @change="toggleAll" />
          </th>
          <th v-for="column in columns" :key="column.key" scope="col" :aria-sort="ariaSort(column)" :class="{ 'ui-datatable--end': column.align === 'end' }">
            <button v-if="column.sortable === true" type="button" class="ui-datatable__sort" @click="emit('sort', column.key)">
              {{ column.label }}
              <span aria-hidden="true">{{ sort?.key === column.key ? (sort.desc ? "↓" : "↑") : "↕" }}</span>
            </button>
            <template v-else>{{ column.label }}</template>
          </th>
          <th v-if="$slots.actions" scope="col"><span class="ui-list__sr">{{ text.actions }}</span></th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="row in rows"
          :key="rowKey(row)"
          :class="[rowClass?.(row), { 'ui-datatable__row--click': clickable === true, 'ui-datatable__row--selected': chosen.has(rowKey(row)) }]"
          :tabindex="clickable === true ? 0 : undefined"
          @click="open($event, row)"
          @keydown.enter="open($event, row)"
          @keydown.space="open($event, row)"
        >
          <td v-if="selectable" class="ui-datatable__check">
            <input type="checkbox" :aria-label="fmt(text.selectRow, { n: nameOf(row) })" :checked="chosen.has(rowKey(row))" @change="toggleRow(row)" />
          </td>
          <td v-for="column in columns" :key="column.key" :class="{ 'ui-datatable--end': column.align === 'end' }">
            <slot :name="`cell-${column.key}`" :row="row">{{ cell(column, row) }}</slot>
          </td>
          <td v-if="$slots.actions" class="ui-datatable--end"><slot name="actions" :row="row" /></td>
        </tr>
        <tr v-if="rows.length === 0">
          <td class="ui-datatable__empty" :colspan="columns.length + ($slots.actions ? 1 : 0) + (selectable ? 1 : 0)">
            <slot name="empty">{{ text.empty }}</slot>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
