<script setup lang="ts" generic="R">
import { nextTick, onBeforeUnmount, ref, useId, useTemplateRef } from "vue";

import { columnLabel, type ListColumn } from "./listDefinition";
import { editError, editValue } from "./listChanges";
import { fmt, useListText } from "./listText";
import type { List } from "./useList";

/**
 * One editable table cell (a column with `edit`): the cell's content (default slot) and an edit button; the button or a
 * double-click opens the editor (text box, select or checkbox). Enter in the field saves through `list.saveCell`,
 * Escape cancels, and the Save and Cancel buttons do what they say with Enter and Space; all return focus to the edit
 * button. While it is open `list.editing` is true (auto-refresh waits); while it saves
 * the editor is busy; a failed save keeps it open with the reason as an alert tied to the field.
 */
const props = defineProps<{ list: Pick<List<R>, "editing" | "saveCell">; row: R; column: ListColumn<R>; name: string }>();
defineSlots<{ default?: () => unknown }>();
const text = useListText();
const uid = useId();
const errorId = `${uid}-error`;

const open = ref(false);
const draft = ref<string | boolean>("");
const busy = ref(false);
const error = ref("");
const field = useTemplateRef<HTMLInputElement | HTMLSelectElement>("field");
const button = useTemplateRef<HTMLButtonElement>("button");

async function start(): Promise<void> {
  const { edit } = props.column;
  if (edit === undefined || open.value) return;
  draft.value = editValue(edit, props.row, props.column.key);
  error.value = "";
  open.value = true;
  props.list.editing.value = true;
  await nextTick();
  field.value?.focus();
}

async function close(): Promise<void> {
  open.value = false;
  error.value = "";
  props.list.editing.value = false;
  await nextTick();
  button.value?.focus();
}

async function save(): Promise<void> {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  try {
    await props.list.saveCell(props.row, props.column, draft.value);
    busy.value = false;
    await close();
  } catch (failure) {
    busy.value = false;
    error.value = editError(failure, text);
    await nextTick();
    field.value?.focus();
  }
}

/** Keys in the editor stay here: Enter in the field saves, Escape cancels, and no list shortcut runs behind it. */
function onKey(event: KeyboardEvent): void {
  event.stopPropagation();
  // A button keeps its own Enter: on Cancel it cancels, on Save the click saves.
  if (event.key === "Enter" && !(event.target instanceof HTMLButtonElement)) {
    event.preventDefault();
    void save();
  } else if (event.key === "Escape") {
    event.preventDefault();
    if (!busy.value) void close();
  }
}

function onInput(event: Event): void {
  const target = event.target;
  if (target instanceof HTMLInputElement && target.type === "checkbox") draft.value = target.checked;
  else if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) draft.value = target.value;
}

onBeforeUnmount(() => {
  if (open.value) props.list.editing.value = false;
});
</script>

<template>
  <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -- the double-click is a mouse shortcut; the edit button is the keyboard path -->
  <div class="ui-list__editcell" :data-editing="open || undefined" @dblclick.stop="start">
    <template v-if="!open">
      <span class="ui-list__editvalue"><slot /></span>
      <button
        ref="button"
        type="button"
        class="ui-list__btn ui-list__editbtn"
        data-cell-edit
        :aria-label="fmt(text.editCell, { column: columnLabel(column), n: name })"
        :title="fmt(text.editCell, { column: columnLabel(column), n: name })"
        @click="start"
      >
        <span aria-hidden="true">✎</span>
      </button>
    </template>
    <span v-else class="ui-list__editor" :aria-busy="busy" data-cell-editor @keydown="onKey">
      <input
        v-if="column.edit?.kind === 'text'"
        ref="field"
        type="text"
        :value="draft"
        :disabled="busy"
        :aria-label="fmt(text.editCell, { column: columnLabel(column), n: name })"
        :aria-invalid="error !== '' || undefined"
        :aria-describedby="error !== '' ? errorId : undefined"
        @input="onInput"
      />
      <select
        v-else-if="column.edit?.kind === 'enum'"
        ref="field"
        :value="draft"
        :disabled="busy"
        :aria-label="fmt(text.editCell, { column: columnLabel(column), n: name })"
        :aria-invalid="error !== '' || undefined"
        :aria-describedby="error !== '' ? errorId : undefined"
        @change="onInput"
      >
        <option v-for="option in column.edit.options" :key="option.value" :value="option.value">{{ option.label }}</option>
      </select>
      <input
        v-else
        ref="field"
        type="checkbox"
        :checked="draft === true"
        :disabled="busy"
        :aria-label="fmt(text.editCell, { column: columnLabel(column), n: name })"
        :aria-invalid="error !== '' || undefined"
        :aria-describedby="error !== '' ? errorId : undefined"
        @change="onInput"
      />
      <button type="button" class="ui-list__btn" data-cell-save :disabled="busy" @click="save">{{ text.save }}</button>
      <button type="button" class="ui-list__btn" data-cell-cancel :disabled="busy" @click="close">{{ text.cancel }}</button>
      <span v-if="busy" class="ui-list__sr" role="status">{{ text.working }}</span>
      <span v-if="error !== ''" :id="errorId" class="ui-list__editerror" role="alert" data-cell-error>{{ error }}</span>
    </span>
  </div>
</template>
