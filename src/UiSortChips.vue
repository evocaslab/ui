<script setup lang="ts" generic="F extends string">
import { held, useFocusWhenRemoved } from "./shell/keepFocus";
import "./lists/lists.css";
import { computed, nextTick, ref } from "vue";

import { fmt, useListText } from "./lists/listText";
import UiHelpHint from "./UiHelpHint.vue";

/**
 * The sort levels of a list as chips: a click flips the direction, the remove button drops a level, the select adds one.
 * With several levels each chip shows its place (1, 2, 3) and "earlier" / "later" buttons move it; the first level has
 * no "earlier" and the last no "later", and focus follows the moved level.
 * `v-model` is the ordered levels; `fields` are the fields that can be sorted and `label` names one. `help` describes a
 * field (empty or undefined for none): each chip of a described field gets an info button (`UiHelpHint`).
 */
export interface SortLevel<Field extends string = string> {
  field: Field;
  desc: boolean;
}

type Direction = "earlier" | "later";

const props = defineProps<{ fields: readonly F[]; label: (field: F) => string; help?: (field: F) => string | undefined; disabled?: boolean }>();
function helpOf(field: F): string {
  return props.help?.(field) ?? "";
}
const model = defineModel<SortLevel<F>[]>({ required: true });
const text = useListText();
const root = ref<HTMLElement | null>(null);
const unused = computed(() => props.fields.filter((field) => !model.value.some((level) => level.field === field)));

function flip(index: number): void {
  model.value = model.value.map((level, at) => (at === index ? { ...level, desc: !level.desc } : level));
}
// The ✕ of a removed level, and a move button that reaches an end, go away.
useFocusWhenRemoved(() => model.value, () => root.value);
function remove(index: number): void {
  model.value = model.value.filter((_, at) => at !== index);
}
async function move(index: number, direction: Direction): Promise<void> {
  const target = direction === "earlier" ? index - 1 : index + 1;
  const level = model.value[index];
  if (level === undefined || target < 0 || target >= model.value.length) return;
  const rest = model.value.filter((_, at) => at !== index);
  model.value = [...rest.slice(0, target), level, ...rest.slice(target)];
  await nextTick();
  // Focus follows the moved level: the same button when it still shows, else the other move button.
  const chip = root.value?.querySelector<HTMLElement>(`[data-sort-field="${CSS.escape(level.field)}"]`);
  const button = chip?.querySelector<HTMLElement>(`[data-move="${direction}"]`) ?? chip?.querySelector<HTMLElement>("[data-move]");
  button?.focus();
}
function add(event: Event): void {
  const select = event.target as HTMLSelectElement; // reason: the handler is bound to a <select>
  const field = props.fields.find((candidate) => candidate === select.value);
  if (field !== undefined) model.value = [...model.value, { field, desc: false }];
  select.value = "";
}
</script>

<template>
  <div ref="root" class="ui-sortchips" role="group" :aria-label="text.sortBy">
    <span class="ui-sortchips__title">{{ text.sortBy }}</span>
    <span v-for="(level, index) in model" :key="level.field" class="ui-sortchips__chip" :data-sort-field="level.field">
      <button
        type="button"
        class="ui-list__btn"
        v-bind="held(disabled === true)"
        :title="fmt(level.desc ? text.sortFlipToAsc : text.sortFlipToDesc, { n: label(level.field) })"
        @click="flip(index)"
      >
        <span v-if="model.length > 1" class="ui-sortchips__order">{{ index + 1 }}.</span>
        {{ label(level.field) }}
        <span aria-hidden="true">{{ level.desc ? "↓" : "↑" }}</span>
        <span class="ui-list__sr">{{ level.desc ? text.sortDescending : text.sortAscending }}</span>
      </button>
      <UiHelpHint v-if="helpOf(level.field) !== ''" :text="helpOf(level.field)" :about="label(level.field)" class="ui-sortchips__help" />
      <button
        v-if="model.length > 1 && index > 0"
        type="button"
        class="ui-list__btn"
        data-move="earlier"
        v-bind="held(disabled === true)"
        :aria-label="fmt(text.sortMoveEarlier, { n: label(level.field) })"
        :title="fmt(text.sortMoveEarlier, { n: label(level.field) })"
        @click="move(index, 'earlier')"
      >
        <span aria-hidden="true">←</span>
      </button>
      <button
        v-if="model.length > 1 && index < model.length - 1"
        type="button"
        class="ui-list__btn"
        data-move="later"
        v-bind="held(disabled === true)"
        :aria-label="fmt(text.sortMoveLater, { n: label(level.field) })"
        :title="fmt(text.sortMoveLater, { n: label(level.field) })"
        @click="move(index, 'later')"
      >
        <span aria-hidden="true">→</span>
      </button>
      <button
        v-if="model.length > 1"
        type="button"
        class="ui-list__btn"
        v-bind="held(disabled === true)"
        :aria-label="fmt(text.sortRemove, { n: label(level.field) })"
        :title="fmt(text.sortRemove, { n: label(level.field) })"
        @click="remove(index)"
      >
        ✕
      </button>
    </span>
    <select v-if="unused.length > 0" class="ui-list__btn" :disabled="disabled === true" :aria-label="text.sortAdd" @change="add">
      <option value="">{{ text.sortAdd }}</option>
      <option v-for="field in unused" :key="field" :value="field">{{ label(field) }}</option>
    </select>
  </div>
</template>
