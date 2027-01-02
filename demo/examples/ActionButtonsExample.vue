<script setup lang="ts">
import { nextTick, ref, useTemplateRef } from "vue";
import { moveItem, moveTarget, UiActionButton, UiDragHandle, UiIconButton, useReorder } from "@evocaslab/ui";
import type { DragMove } from "@evocaslab/ui";

const TRASH = "M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6v12ZM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4Z";
const SAVE = "M17 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V7l-4-4Zm-5 16a3 3 0 1 1 0-6 3 3 0 0 1 0 6ZM6 8V5h9v3H6Z";

const items = ref(["Header", "Footer", "Page number", "Watermark"]);
const move = (from: number, to: number): void => moveItem(items.value, from, to);
const { handle, row, over } = useReorder(move);
const onKey = (index: number, to: DragMove): void => move(index, moveTarget(index, to, items.value.length));
// The pressed button goes with its row: the row now in that place takes the focus, or the list when none is left.
const list = useTemplateRef<HTMLUListElement>("list");
async function remove(index: number): Promise<void> {
  items.value.splice(index, 1);
  await nextTick();
  const buttons = list.value?.querySelectorAll<HTMLElement>("li > button:last-child") ?? [];
  (buttons[Math.min(index, buttons.length - 1)] ?? list.value)?.focus();
}
const wait = (): Promise<void> => new Promise((done) => setTimeout(done, 1200));
</script>

<template>
  <p>
    <UiActionButton variant="primary" :icon="SAVE" :on-click="wait">Save (takes a moment)</UiActionButton>
  </p>
  <p style="display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2)">
    <UiActionButton data-demo-state="button-disabled" :icon="SAVE" disabled>Save draft</UiActionButton>
    <UiIconButton data-demo-state="icon-button-disabled" :icon="TRASH" name="Delete the cover page" tip="Delete" variant="danger" disabled />
  </p>
  <ul ref="list" tabindex="-1" style="list-style: none; padding: 0; max-width: 28rem; display: grid; gap: 0.5rem">
    <li
      v-for="(item, index) in items"
      :key="item"
      v-bind="row(index)"
      :style="{ display: 'flex', alignItems: 'center', gap: 'var(--ui-space-2)', background: over === index ? 'color-mix(in srgb, currentColor 10%, transparent)' : undefined }"
    >
      <UiDragHandle v-bind="handle(index)" :label="`Move ${item}`" hint="Drag, or press Up or Down to move" @move="onKey(index, $event)" />
      <span style="flex: 1">{{ item }}</span>
      <UiIconButton :icon="TRASH" :name="`Delete ${item}`" tip="Delete" variant="danger" @click="remove(index)" />
    </li>
  </ul>
</template>
