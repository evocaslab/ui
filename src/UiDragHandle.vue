<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, useId, useTemplateRef, watch } from "vue";

import "./spacing.css";
import "./actions.css";
import type { DragMove } from "./reorder";

defineOptions({ inheritAttrs: false });

const GRIP = "M9 3h2v2H9V3Zm4 0h2v2h-2V3ZM9 7h2v2H9V7Zm4 0h2v2h-2V7Zm-4 4h2v2H9v-2Zm4 0h2v2h-2v-2Zm-4 4h2v2H9v-2Zm4 0h2v2h-2v-2Zm-4 4h2v2H9v-2Zm4 0h2v2h-2v-2Z";
const MOVES: Record<string, DragMove> = { ArrowUp: "up", ArrowDown: "down", Home: "first", End: "last" };
const TAP_MOVES: readonly { to: DragMove; glyph: string; name: string }[] = [
  { to: "first", glyph: "⤒", name: "first" },
  { to: "up", glyph: "↑", name: "up" },
  { to: "down", glyph: "↓", name: "down" },
  { to: "last", glyph: "⤓", name: "last" },
];

/**
 * The grip of a row that can be put in another place. With a pointer it is dragged: bind `useReorder().handle(index)`
 * to it (`v-bind`) and the row with `row(index)`. A single tap opens move buttons (first, up, down, last) as the
 * non-drag twin (WCAG 2.5.7); Escape or a tap outside closes them. With a keyboard it is a button: Up and Down move
 * the row one place, Home and End to the ends, and the component emits `move` with `up`, `down`, `first` or `last`;
 * the app changes its list (`moveItem`) and the handle takes focus back when the list has been redrawn. `label` is
 * the accessible name (name the row: "Move pattern 3"); `hint` is read with it ("Press Up or Down to move"). The
 * target is 44 px.
 */
const props = defineProps<{ label: string; hint?: string | undefined; disabled?: boolean }>();
const emit = defineEmits<{ move: [to: DragMove] }>();
const root = useTemplateRef<HTMLElement>("root");
const button = useTemplateRef<HTMLButtonElement>("button");
const hintId = useId();
const menuId = useId();
const open = ref(false);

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

function toggle(): void {
  if (props.disabled === true) return;
  open.value = !open.value;
}

function close(restoreFocus = false): void {
  if (!open.value) return;
  open.value = false;
  if (restoreFocus) button.value?.focus();
}

function onEscape(event: KeyboardEvent): void {
  if (!open.value) return;
  event.preventDefault();
  event.stopPropagation();
  close(true);
}

async function pick(to: DragMove): Promise<void> {
  if (props.disabled === true) return;
  emit("move", to);
  await nextTick();
}

function onOutside(event: Event): void {
  if (!(event.target instanceof Node) || !root.value?.contains(event.target)) close();
}

watch(open, (isOpen) => {
  if (isOpen) document.addEventListener("pointerdown", onOutside, true);
  else document.removeEventListener("pointerdown", onOutside, true);
});
onBeforeUnmount(() => document.removeEventListener("pointerdown", onOutside, true));

defineExpose({ focus: () => button.value?.focus() });
</script>

<template>
  <span ref="root" class="ui-drag-handle">
    <button
      ref="button"
      v-bind="$attrs"
      type="button"
      class="ui-action ui-action--handle"
      :aria-label="label"
      :aria-describedby="hint === undefined ? undefined : hintId"
      :aria-expanded="open"
      :aria-controls="open ? menuId : undefined"
      aria-keyshortcuts="ArrowUp ArrowDown Home End"
      :disabled="disabled"
      @click="toggle"
      @dragstart="open = false"
      @keydown="onKey"
      @keydown.esc="onEscape"
    >
      <svg class="ui-action__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="GRIP" /></svg>
      <span v-if="hint !== undefined" :id="hintId" class="ui-action__hint">{{ hint }}</span>
    </button>
    <span v-if="open" :id="menuId" class="ui-drag-handle__menu" role="group" :aria-label="label">
      <button
        v-for="item in TAP_MOVES"
        :key="item.to"
        type="button"
        class="ui-action ui-drag-handle__move"
        :data-drag-move="item.to"
        :aria-label="`${label}: ${item.name}`"
        @click="pick(item.to)"
        @keydown.esc="onEscape"
      >
        <span aria-hidden="true">{{ item.glyph }}</span>
      </button>
    </span>
  </span>
</template>
