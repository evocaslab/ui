<script setup lang="ts">
import { ref, useTemplateRef } from "vue";

import "./contextActions.css";
import { useContextActions, type ContextActionsOptions, type ContextPoint } from "./contextActions";
import { useShellText } from "./shell/shellText";
import UiContextMenu from "./UiContextMenu.vue";
import type { RowActionItem } from "./UiRowActions.vue";

/**
 * Wraps a table row, card, map point or tag so that an extra actions menu opens on the right mouse button, a long
 * press (about 500 ms on touch, cancelled by movement) and the context-menu key or Shift+F10 on the focused wrapper
 * (give it `tabindex="0"` through the `focusable` prop when its content is not focusable already). The browser menu
 * is suppressed on this element only. A menu is never the only path: a visible "more" button (`more`, on by default;
 * turn it off only when an existing control opens the same menu through `open()`) reaches the same menu. `items` are
 * `RowActionItem`s; the menu follows `UiContextMenu`'s keyboard rules. `as` picks the wrapper tag (default `div`).
 * Slot: the wrapped content.
 */
const props = withDefaults(
  defineProps<{
    items: readonly RowActionItem[];
    as?: string;
    more?: boolean;
    focusable?: boolean;
    label?: string | undefined;
    longPressMs?: number | undefined;
    disabled?: boolean;
  }>(),
  { as: "div", more: true, focusable: false, label: undefined, longPressMs: undefined, disabled: false },
);
const text = useShellText();
const shown = ref(false);
const point = ref<ContextPoint>({ x: 0, y: 0 });
const moreButton = useTemplateRef<HTMLButtonElement>("moreBtn");

function show(at: ContextPoint): void {
  if (props.disabled || props.items.length === 0) return;
  point.value = at;
  shown.value = true;
}
const options: ContextActionsOptions = props.longPressMs === undefined ? {} : { longPressMs: props.longPressMs };
const handlers = useContextActions((at) => show(at), options);
function openFromButton(): void {
  const box = moreButton.value?.getBoundingClientRect();
  show(box === undefined ? { x: 0, y: 0 } : { x: box.left, y: box.bottom });
}
defineExpose({ open: show });
</script>

<template>
  <component
    :is="as"
    class="ui-ctx"
    :class="{ 'ui-ctx--disabled': disabled }"
    :tabindex="focusable ? 0 : undefined"
    v-bind="disabled ? {} : handlers"
  >
    <slot />
    <button
      v-if="more && !disabled"
      ref="moreBtn"
      type="button"
      class="ui-ctx__more"
      aria-haspopup="menu"
      :aria-expanded="shown"
      :aria-label="label ?? text.contextMore"
      :title="label ?? text.contextMore"
      @click="openFromButton"
    >
      <span aria-hidden="true">⋮</span>
    </button>
    <UiContextMenu v-model:open="shown" :items="items" :point="point" :label="label ?? text.contextMenu" />
  </component>
</template>
