<script setup lang="ts" generic="R, K extends string">
import "./static/parts.css";
import "./lists/lists.css";
import "./recordFacts.css";
import { computed, nextTick, ref, useTemplateRef } from "vue";

import ListCellEdit from "./lists/ListCellEdit.vue";
import { columnLabel, type ListColumn } from "./lists/listDefinition";
import { afterSave, cellSaver, type ListNotice } from "./lists/listChanges";
import { useListText } from "./lists/listText";
import { factTexts, type ListRecord } from "./lists/record";
import RecordFact from "./lists/RecordFact.vue";

/**
 * The facts of one record on its detail page, from the same `defineRecord` as its list: a label over each value, in two
 * columns when its own box is 600 px or wider. `fields` picks the facts and their order (default: every field but the
 * title); an empty value reads "none", `tags` are chips and a field with a `tone` is a badge with the tone's icon.
 * A field with `edit` is edited in place, as in the list's table: the pencil or a double-click opens the editor, Enter
 * saves, Escape cancels, and a status line says what was saved, with Undo. `saved` comes after each save and each undo:
 * load the record again there when your `save` does not change `row` itself. The `fact-<key>` slot (`row`, `text`) draws
 * one value your way.
 */
const props = defineProps<{ record: ListRecord<R, K>; row: R; fields?: readonly NoInfer<K>[] | undefined }>();
const emit = defineEmits<{ saved: [row: R, key: K] }>();
defineSlots<Partial<Record<`fact-${string}`, (props: { row: R; text: string }) => unknown>>>();
const text = useListText();

const id = computed(() => props.record.rowId(props.row));
const columns = computed(() => {
  const byKey = new Map<string, ListColumn<R>>(props.record.columns.map((column) => [column.key, column]));
  const keys = props.fields ?? (Object.keys(props.record.fields) as K[]).filter((key) => key !== props.record.title); // reason: the keys of `fields` are K
  return keys.flatMap((key) => {
    const column = byKey.get(key);
    if (column === undefined) return [];
    const edit = column.edit === undefined ? {} : { edit: afterSave(column.edit, (row) => emit("saved", row, key)) };
    return [{ key, field: props.record.fields[key], column: { ...column, ...edit } }];
  });
});
const name = computed(() => props.record.columns.find((column) => column.key === props.record.title)?.value?.(props.row) ?? id.value);

const bar = useTemplateRef<HTMLElement>("bar");
// One state per record: a save that ends after the page went on to another record must not speak, or undo, there.
const edits = computed(() => {
  const notice = ref<ListNotice | null>(null);
  const changeBusy = ref(false);
  return { id: id.value, notice, changeBusy, editing: ref(false), saveCell: cellSaver(props.record, { notice, changeBusy, text }) };
});
const notice = computed(() => edits.value.notice.value);
const busy = computed(() => edits.value.changeBusy.value);
function dismiss(): void {
  edits.value.notice.value = null;
}

async function undo(): Promise<void> {
  await notice.value?.undo?.();
  await nextTick();
  bar.value?.querySelector("button")?.focus();
}
</script>

<template>
  <div class="ui-facts">
    <dl class="ui-facts__list">
      <!-- Keyed by the record too: an open editor must not stay open over the next record. -->
      <div v-for="{ key, field, column } in columns" :key="`${id} ${key}`" class="ui-facts__fact" :data-fact="key">
        <dt>{{ columnLabel(column) }}</dt>
        <dd>
          <ListCellEdit v-if="column.edit" :list="edits" :row="row" :column="column" :name="name">
            <slot :name="`fact-${key}`" :row="row" :text="column.value?.(row) ?? ''"><RecordFact :texts="factTexts(field, row, column)" :is-tags="field.kind === 'tags'" :tone="field.tone?.(row)" /></slot>
          </ListCellEdit>
          <slot v-else :name="`fact-${key}`" :row="row" :text="column.value?.(row) ?? ''"><RecordFact :texts="factTexts(field, row, column)" :is-tags="field.kind === 'tags'" :tone="field.tone?.(row)" /></slot>
        </dd>
      </div>
    </dl>
    <div ref="bar" class="ui-list__notice" role="status" data-facts-notice :data-kind="notice?.kind">
      <template v-if="notice">
        <span>{{ notice.message }}</span>
        <button v-if="notice.undo" type="button" class="ui-list__btn" data-facts-undo :disabled="busy" @click="undo">{{ text.undo }}</button>
        <button type="button" class="ui-list__btn" data-facts-dismiss @click="dismiss">{{ text.dismiss }}</button>
      </template>
    </div>
  </div>
</template>
