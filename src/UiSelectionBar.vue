<script setup lang="ts">
import { computed, useTemplateRef } from "vue";

import "./shell/shell.css";
import { vSaid } from "./shell/announce";
import { fmt } from "./lists/listText";
import { useFocusAfterChange } from "./shell/keepFocus";
import { useShellText } from "./shell/shellText";

/**
 * The header of a list with bulk selection: a page checkbox (indeterminate when only some rows are selected), the count
 * as a polite status, the Gmail-style "Select all N matching" offer when the whole page is selected and more rows match,
 * a Clear button and a default slot for the bulk actions (shown while something is selected). The page owns the
 * selection: this bar shows `page` ("all" | "some" | "none"), `count`, `total` (rows matching the filters), `pageSize`,
 * `matching` (all matching rows are selected) and `stale` (that was done under other filters), and emits `selectPage`,
 * `deselectPage`, `selectMatching` and `clear`. `hint` (optional) is shown in place of the count while nothing is selected, so the lone checkbox says what it does
 * ("Select several"). When a pressed button goes away with the selection (Clear, "Select all N matching", a bulk action), the
 * focus moves to the checkbox. Targets are at least 44 px; texts come from `uiShellConfigKey`.
 */
const props = defineProps<{
  page: "all" | "some" | "none";
  count: number;
  total: number;
  pageSize: number;
  matching: boolean;
  stale?: boolean;
  disabled?: boolean;
  hint?: string;
}>();
const emit = defineEmits<{ selectPage: []; deselectPage: []; selectMatching: []; clear: [] }>();
const text = useShellText();
const offerAll = computed(() => !props.matching && props.page === "all" && props.total > props.pageSize && props.count < props.total);
const summary = computed(() =>
  props.count === 0 ? "" : fmt(props.matching ? text.selectionCountMatching : text.selectionCount, { n: props.count }),
);
const bar = useTemplateRef<HTMLElement>("bar");
const checkbox = useTemplateRef<HTMLInputElement>("checkbox");
useFocusAfterChange(
  () => `${String(props.count > 0)} ${String(offerAll.value)}`,
  () => bar.value,
  () => checkbox.value,
);
function toggle(): void {
  if (props.page === "all") emit("deselectPage");
  else emit("selectPage");
}
</script>

<template>
  <div ref="bar" class="ui-selbar">
    <label class="ui-selbar__box">
      <input
        ref="checkbox"
        type="checkbox"
        :checked="page === 'all'"
        :indeterminate.prop="page === 'some'"
        :disabled="disabled === true"
        :aria-label="page === 'all' ? text.selectionDeselectPage : text.selectionSelectPage"
        @change="toggle"
      />
    </label>
    <span class="ui-selbar__count" role="status">{{ summary }}</span>
    <span v-if="count === 0 && hint !== undefined && hint !== ''" class="ui-selbar__hint">{{ hint }}</span>
    <button v-if="offerAll" type="button" class="ui-selbar__btn" @click="emit('selectMatching')">{{ fmt(text.selectionSelectMatching, { n: total }) }}</button>
    <button v-if="count > 0" type="button" class="ui-selbar__btn" @click="emit('clear')">{{ text.selectionClear }}</button>
    <span v-if="count > 0" class="ui-selbar__actions"><slot /></span>
    <p v-if="matching && stale === true" class="ui-selbar__stale" v-said role="status" aria-live="off">{{ text.selectionStale }}</p>
  </div>
</template>
