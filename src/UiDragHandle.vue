<script setup lang="ts">
import { nextTick, useId, useTemplateRef } from "vue";

import "./spacing.css";
import "./actions.css";
import type { DragMove } from "./reorder";

const GRIP = "M9 3h2v2H9V3Zm4 0h2v2h-2V3ZM9 7h2v2H9V7Zm4 0h2v2h-2V7Zm-4 4h2v2H9v-2Zm4 0h2v2h-2v-2Zm-4 4h2v2H9v-2Zm4 0h2v2h-2v-2Zm-4 4h2v2H9v-2Zm4 0h2v2h-2v-2Z";
const MOVES: Record<string, DragMove> = { ArrowUp: "up", ArrowDown: "down", Home: "first", End: "last" };

/**
 * The grip of a row that can be put in another place. With a pointer it is dragged: bind `useReorder().handle(index)`
 * to it (`v-bind`) and the row with `row(index)`. Without one it is a button: Up and Down move the row one place,
 * Home and End to the ends, and the component emits `move` with `up`, `down`, `first` or `last`; the app changes its
 * list (`moveItem`) and the handle takes focus back when the list has been redrawn. `label` is the accessible name
 * (name the row: "Move pattern 3"); `hint` is read with it ("Press Up or Down to move"). The target is 44 px.
 */
const props = defineProps<{ label: string; hint?: string | undefined; disabled?: boolean }>();
const emit = defineEmits<{ move: [to: DragMove] }>();
const button = useTemplateRef<HTMLButtonElement>("button");
const hintId = useId();

async function onKey(event: KeyboardEvent): Promise<void> {
  if (props.disabled === true || event.altKey || event.ctrlKey || event.metaKey) return;
  const to = MOVES[event.key];
  if (to === undefined) return;
  event.preventDefault();
  const el = button.value;
  emit("move", to);
  // A moved row can be rebuilt by the page, which drops the focus: take it back.
  await nextTick();
  if (el?.isConnected === true && document.activeElement !== el) el.focus();
}

defineExpose({ focus: () => button.value?.focus() });
</script>

<template>
  <button
    ref="button"
    type="button"
    class="ui-action ui-action--handle"
    :aria-label="label"
    :aria-describedby="hint === undefined ? undefined : hintId"
    aria-keyshortcuts="ArrowUp ArrowDown Home End"
    :disabled="disabled"
    @keydown="onKey"
  >
    <svg class="ui-action__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="GRIP" /></svg>
    <span v-if="hint !== undefined" :id="hintId" class="ui-action__hint">{{ hint }}</span>
  </button>
</template>
