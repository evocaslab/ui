<script setup lang="ts">
import "./lists/lists.css";
import { useListText } from "./lists/listText";

/**
 * A menu to pick which table columns show: a checkbox per column (a `locked` one stays on) and a reset to the defaults.
 * `v-model` holds the visible keys in the order of `columns`. For a list built on `useList`, `UiListToolbar` already
 * has this chooser; use this one for a table the page manages itself.
 */
export interface ColumnsMenuColumn {
  key: string;
  label: string;
  locked?: boolean;
}

const props = defineProps<{ columns: readonly ColumnsMenuColumn[] }>();
const visible = defineModel<string[]>({ required: true });
const emit = defineEmits<{ reset: [] }>();
const text = useListText();

function toggle(key: string, on: boolean): void {
  const keys = new Set(visible.value);
  if (on) keys.add(key);
  else keys.delete(key);
  visible.value = props.columns.filter((column) => keys.has(column.key)).map((column) => column.key);
}
function checkedOf(event: Event): boolean {
  return (event.target as HTMLInputElement).checked; // reason: the handler is bound to a checkbox
}
</script>

<template>
  <details class="ui-list__pop ui-columns">
    <summary class="ui-list__btn">{{ text.columns }}</summary>
    <div>
      <label v-for="column in columns" :key="column.key">
        <input
          type="checkbox"
          :checked="column.locked === true || visible.includes(column.key)"
          :disabled="column.locked === true"
          @change="toggle(column.key, checkedOf($event))"
        />
        {{ column.label }}
      </label>
      <button type="button" class="ui-list__btn" @click="emit('reset')">{{ text.columnsReset }}</button>
    </div>
  </details>
</template>
