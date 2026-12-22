<script setup lang="ts">
import { computed, nextTick, ref } from "vue";

import "./lists/lists.css";
import { fmt, useListText } from "./lists/listText";

/**
 * A menu to pick which table columns show and in what order: a checkbox per column (a `locked` one stays on), "up" and
 * "down" buttons on each shown column, and a reset to the defaults. `v-model` holds the visible keys in display order:
 * render the table's columns in that order. A hidden column is listed after the column before it in `columns`. For a
 * list built on `useList`, `UiListToolbar` already has a chooser; use this one for a table the page manages itself.
 */
export interface ColumnsMenuColumn {
  key: string;
  label: string;
  locked?: boolean;
}

type Direction = "up" | "down";

// `title` and `resetText` rename the menu and its reset (default "Columns", "Reset columns"); `UiListToolbar` uses
// them for its "Shown filters" chooser.
const props = defineProps<{ columns: readonly ColumnsMenuColumn[]; title?: string | undefined; resetText?: string | undefined }>();
const visible = defineModel<string[]>({ required: true });
const emit = defineEmits<{ reset: [] }>();
const text = useListText();
const root = ref<HTMLElement | null>(null);

/** The rows in display order: the visible keys as the model orders them, each hidden one after its `columns` neighbour. */
const ordered = computed<ColumnsMenuColumn[]>(() => {
  const byKey = new Map(props.columns.map((column) => [column.key, column]));
  const out = visible.value.flatMap((key) => byKey.get(key) ?? []);
  props.columns.forEach((column, index) => {
    if (out.includes(column)) return;
    const before = props.columns.slice(0, index).reverse().find((candidate) => out.includes(candidate));
    out.splice(before === undefined ? 0 : out.indexOf(before) + 1, 0, column);
  });
  return out;
});

// The panel opens from the summary's start edge; when that would leave the window it opens from the end edge.
const alignEnd = ref(false);
async function onToggle(): Promise<void> {
  alignEnd.value = false;
  if (root.value?.hasAttribute("open") !== true) return;
  await nextTick();
  const panel = root.value.querySelector(":scope > div");
  alignEnd.value = panel !== null && panel.getBoundingClientRect().right > window.innerWidth;
}

function toggle(key: string, on: boolean): void {
  const keys = new Set(visible.value);
  if (on) keys.add(key);
  else keys.delete(key);
  visible.value = ordered.value.filter((column) => keys.has(column.key)).map((column) => column.key);
}
function checkedOf(event: Event): boolean {
  return (event.target as HTMLInputElement).checked; // reason: the handler is bound to a checkbox
}
async function move(key: string, direction: Direction): Promise<void> {
  const index = visible.value.indexOf(key);
  const target = direction === "up" ? index - 1 : index + 1;
  if (index < 0 || target < 0 || target >= visible.value.length) return;
  const rest = visible.value.filter((candidate) => candidate !== key);
  visible.value = [...rest.slice(0, target), key, ...rest.slice(target)];
  await nextTick();
  // Focus follows the moved column: the same button when it still shows, else the other move button.
  const row = root.value?.querySelector<HTMLElement>(`[data-column="${CSS.escape(key)}"]`);
  const button = row?.querySelector<HTMLElement>(`[data-move="${direction}"]`) ?? row?.querySelector<HTMLElement>("[data-move]");
  button?.focus();
}
</script>

<template>
  <details ref="root" class="ui-list__pop ui-columns" :data-align="alignEnd ? 'end' : undefined" @toggle="onToggle">
    <summary class="ui-list__btn">{{ title ?? text.columns }}</summary>
    <div>
      <div v-for="column in ordered" :key="column.key" class="ui-columns__row" :data-column="column.key">
        <label>
          <input
            type="checkbox"
            :checked="column.locked === true || visible.includes(column.key)"
            :disabled="column.locked === true"
            @change="toggle(column.key, checkedOf($event))"
          />
          {{ column.label }}
        </label>
        <button
          v-if="visible.indexOf(column.key) > 0"
          type="button"
          class="ui-list__btn"
          data-move="up"
          :aria-label="fmt(text.columnMoveUp, { n: column.label })"
          :title="fmt(text.columnMoveUp, { n: column.label })"
          @click="move(column.key, 'up')"
        >
          <span aria-hidden="true">↑</span>
        </button>
        <button
          v-if="visible.includes(column.key) && visible.indexOf(column.key) < visible.length - 1"
          type="button"
          class="ui-list__btn"
          data-move="down"
          :aria-label="fmt(text.columnMoveDown, { n: column.label })"
          :title="fmt(text.columnMoveDown, { n: column.label })"
          @click="move(column.key, 'down')"
        >
          <span aria-hidden="true">↓</span>
        </button>
      </div>
      <button type="button" class="ui-list__btn" @click="emit('reset')">{{ resetText ?? text.columnsReset }}</button>
    </div>
  </details>
</template>
