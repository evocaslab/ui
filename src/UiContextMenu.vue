<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, useTemplateRef, watch } from "vue";

import "./contextActions.css";
import type { ContextPoint } from "./contextActions";
import type { RowActionItem } from "./UiRowActions.vue";

/**
 * A menu of actions at a point (`point`, viewport coordinates), opened by `UiContextActions` or by your own trigger
 * through `useContextActions`. `v-model:open` shows it; `items` are the same `RowActionItem`s as `UiRowActions` (a
 * `destructive` one is last, after a separator). role=menu with role=menuitem buttons and links; focus moves to the
 * first enabled item when it opens. Arrow keys, Home and End move (wrapping), Escape closes and returns focus to the
 * element that was focused before, Tab closes (focus never leaves into the page behind it), a press outside closes,
 * choosing an item runs it and closes. The panel stays inside the viewport. `label` names the menu.
 */
const props = defineProps<{ items: readonly RowActionItem[]; point: ContextPoint; label: string }>();
const open = defineModel<boolean>("open", { default: false });
const emit = defineEmits<{ close: [] }>();
const panel = useTemplateRef<HTMLElement>("panel");
const shift = ref<ContextPoint>({ x: 0, y: 0 });
let returnTo: HTMLElement | null = null;

const enabled = (): HTMLElement[] =>
  [...(panel.value?.querySelectorAll<HTMLElement>("[role=menuitem]:not([aria-disabled=true])") ?? [])];
const ordered = (): RowActionItem[] => [
  ...props.items.filter((item) => item.destructive !== true),
  ...props.items.filter((item) => item.destructive === true),
];
const firstDanger = (): RowActionItem | undefined => props.items.find((item) => item.destructive === true);

function off(item: RowActionItem): boolean {
  return item.disabled === true;
}
/** WCAG 2.5.3: use the tooltip as the accessible name only when it contains the visible label. */
function menuName(item: RowActionItem): string | undefined {
  const tooltip = item.tooltip;
  return tooltip !== undefined && tooltip.toLowerCase().includes(item.label.toLowerCase()) ? tooltip : undefined;
}
function close(restoreFocus: boolean): void {
  if (!open.value) return;
  open.value = false;
  emit("close");
  if (restoreFocus && returnTo?.isConnected === true) returnTo.focus();
}
function pick(item: RowActionItem): void {
  if (off(item)) return;
  close(true);
  item.run?.();
}
function onKey(event: KeyboardEvent): void {
  const list = enabled();
  const at = list.indexOf(document.activeElement as HTMLElement); // reason: indexOf of any element is -1 when absent
  const go = (index: number): void => {
    event.preventDefault();
    list[(index + list.length) % list.length]?.focus();
  };
  if (event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    close(true);
  } else if (event.key === "Tab") {
    event.preventDefault();
    close(true);
  } else if (event.key === "ArrowDown") go(at + 1);
  else if (event.key === "ArrowUp") go(at < 0 ? -1 : at - 1);
  else if (event.key === "Home") go(0);
  else if (event.key === "End") go(-1);
}
function onPress(event: Event): void {
  if (open.value && event.target instanceof Node && panel.value?.contains(event.target) === false) close(false);
}
/** Keep the panel inside the viewport: move it back by the overflow, never past the top-left corner. */
function fit(): void {
  const box = panel.value?.getBoundingClientRect();
  if (box === undefined) return;
  const overX = Math.max(0, box.right - document.documentElement.clientWidth);
  const overY = Math.max(0, box.bottom - document.documentElement.clientHeight);
  shift.value = { x: -Math.min(overX, box.left), y: -Math.min(overY, box.top) };
}

watch(open, async (value) => {
  if (!value) {
    document.removeEventListener("pointerdown", onPress, true);
    return;
  }
  returnTo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  shift.value = { x: 0, y: 0 };
  document.addEventListener("pointerdown", onPress, true);
  await nextTick();
  fit();
  enabled()[0]?.focus();
});
onBeforeUnmount(() => document.removeEventListener("pointerdown", onPress, true));
</script>

<template>
  <div
    v-if="open"
    ref="panel"
    class="ui-ctxmenu"
    role="menu"
    tabindex="-1"
    :aria-label="label"
    :style="{ left: `${point.x + shift.x}px`, top: `${point.y + shift.y}px` }"
    @keydown="onKey"
  >
    <template v-for="item in ordered()" :key="item.key">
      <hr v-if="item === firstDanger() && ordered().length > 1 && ordered()[0] !== item" class="ui-ctxmenu__sep" />
      <a
        v-if="item.href !== undefined && !off(item)"
        role="menuitem"
        class="ui-ctxmenu__item"
        :class="{ 'ui-ctxmenu__item--danger': item.destructive }"
        :href="item.href"
        :aria-label="menuName(item)"
        :title="item.tooltip"
        @click="close(false)"
      >
        {{ item.label }}
      </a>
      <button
        v-else
        type="button"
        role="menuitem"
        class="ui-ctxmenu__item"
        :class="{ 'ui-ctxmenu__item--danger': item.destructive }"
        :aria-disabled="off(item) ? 'true' : undefined"
        :aria-label="menuName(item)"
        :title="item.tooltip"
        @click="pick(item)"
      >
        {{ item.label }}
      </button>
    </template>
  </div>
</template>
