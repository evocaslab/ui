<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useId, useTemplateRef, watch } from "vue";

import "./layouts/split.css";
import { useRoom } from "./layouts/useRoom";
import { useShellText } from "./shell/shellText";
import { usePersistedRef } from "./usePersistedRef";

/**
 * Two panes, `main` and `side`, side by side only when both minimums fit the component's own box; otherwise one of them
 * shows (`show`), and the other stays mounted, so it keeps its state. A separator between them is dragged, tapped to
 * open buttons (narrow, reset, widen) as the single-pointer twin (WCAG 2.5.7), or focused and moved with the arrow keys
 * (Shift: bigger steps), Home and End (the limits) and Delete (the default size). The size is the main pane's share of
 * the room; with `persistKey` it is kept as `ui.split.<key>.v1` in `storage` (default: the browser's). When a narrower
 * box hides the pane that had focus, focus moves to the first heading of the pane that stays. `persistKey` and `storage`
 * are read once at setup. Both slots get `{ split }`, and `split` is emitted when it changes. With `single` there is
 * no side pane for now: the main pane takes the room and keeps its state, so a page can add and drop the side without
 * remounting. Texts: `splitResize`, `splitResizeHint` from `uiShellConfigKey`.
 */
const props = withDefaults(
  defineProps<{
    mainMin?: number;
    sideMin?: number;
    show?: "main" | "side";
    persistKey?: string | undefined;
    storage?: (Pick<Storage, "getItem" | "setItem"> & Partial<Pick<Storage, "removeItem">>) | undefined;
    single?: boolean;
  }>(),
  { mainMin: 360, sideMin: 400, show: "main", persistKey: undefined, storage: undefined, single: false },
);
const emit = defineEmits<{ split: [split: boolean] }>();
defineSlots<{
  main?: (scope: { split: boolean }) => unknown;
  side?: (scope: { split: boolean }) => unknown;
}>();

/** The separator's column, and the gap between the panes. */
const SEPARATOR = 24;
const STEP = 16;
const BIG_STEP = 64;
const DEFAULT_SHARE = 0.5;
const DRAG_THRESHOLD = 4;

const text = useShellText();
const mainId = useId();
const root = useTemplateRef<HTMLElement>("root");
const mainPane = useTemplateRef<HTMLElement>("mainPane");
const sidePane = useTemplateRef<HTMLElement>("sidePane");
const bar = useTemplateRef<HTMLElement>("bar");
const separator = useTemplateRef<HTMLElement>("separator");

const room = useRoom(root);
const split = computed(() => !props.single && room.value !== null && room.value >= props.mainMin + props.sideMin + SEPARATOR);
const mainShown = computed(() => props.single || split.value || props.show === "main");
const sideShown = computed(() => !props.single && (split.value || props.show === "side"));

const isShare = (value: unknown): value is number | null => value === null || (typeof value === "number" && value > 0 && value < 1);
const stored =
  props.persistKey === undefined
    ? ref<number | null>(null)
    : usePersistedRef<number | null>(`ui.split.${props.persistKey}.v1`, null, { validate: isShare, ...(props.storage && { storage: props.storage }) });
const dragging = ref<number | null>(null);
const controlsOpen = ref(false);
let dragMoved = false;

const available = computed(() => Math.max(1, (room.value ?? 0) - SEPARATOR));
const lowest = computed(() => props.mainMin / available.value);
const highest = computed(() => 1 - props.sideMin / available.value);
const clamp = (share: number): number => Math.min(highest.value, Math.max(lowest.value, share));
const share = computed(() => clamp(dragging.value ?? stored.value ?? DEFAULT_SHARE));
const percent = (value: number): number => Math.round(value * 100);

const isRtl = (element: Element): boolean => getComputedStyle(element).direction === "rtl";

function stepSize(direction: -1 | 1, big = false): void {
  const step = (big ? BIG_STEP : STEP) / available.value;
  stored.value = clamp(share.value + step * direction);
}

function resetSize(): void {
  stored.value = null;
}

function closeControls(restoreFocus = false): void {
  if (!controlsOpen.value) return;
  controlsOpen.value = false;
  if (restoreFocus) separator.value?.focus();
}

function onEscape(event: KeyboardEvent): void {
  if (!controlsOpen.value) return;
  event.preventDefault();
  event.stopPropagation();
  closeControls(true);
}

function onOutside(event: Event): void {
  if (!(event.target instanceof Node) || !bar.value?.contains(event.target)) closeControls();
}

watch(controlsOpen, (isOpen) => {
  if (isOpen) document.addEventListener("pointerdown", onOutside, true);
  else document.removeEventListener("pointerdown", onOutside, true);
});
onBeforeUnmount(() => document.removeEventListener("pointerdown", onOutside, true));

function onKeydown(event: KeyboardEvent): void {
  const step = (event.shiftKey ? BIG_STEP : STEP) / available.value;
  const toEnd = isRtl(event.currentTarget as Element) ? "ArrowLeft" : "ArrowRight"; // reason: the listener is bound to the separator
  const toStart = toEnd === "ArrowRight" ? "ArrowLeft" : "ArrowRight";
  if (event.key === toEnd) stored.value = clamp(share.value + step);
  else if (event.key === toStart) stored.value = clamp(share.value - step);
  else if (event.key === "Home") stored.value = lowest.value;
  else if (event.key === "End") stored.value = highest.value;
  else if (event.key === "Delete" || event.key === "Backspace") stored.value = null;
  else return;
  event.preventDefault();
  event.stopPropagation();
}

function onPointerdown(event: PointerEvent): void {
  if (event.button !== 0) return;
  const handle = event.currentTarget as HTMLElement; // reason: the listener is bound to the separator
  const from = share.value;
  const x = event.clientX;
  const sign = isRtl(handle) ? -1 : 1;
  dragMoved = false;
  event.preventDefault();
  handle.setPointerCapture(event.pointerId);
  handle.focus();
  const move = (next: PointerEvent): void => {
    if (Math.abs(next.clientX - x) > DRAG_THRESHOLD) dragMoved = true;
    dragging.value = clamp(from + ((next.clientX - x) * sign) / available.value);
  };
  const stop = (): void => {
    handle.removeEventListener("pointermove", move);
    handle.removeEventListener("pointerup", stop);
    handle.removeEventListener("pointercancel", stop);
    if (dragging.value !== null) stored.value = dragging.value;
    dragging.value = null;
  };
  handle.addEventListener("pointermove", move);
  handle.addEventListener("pointerup", stop);
  handle.addEventListener("pointercancel", stop);
}

function onTap(): void {
  if (dragMoved) {
    dragMoved = false;
    return;
  }
  controlsOpen.value = !controlsOpen.value;
}

watch(split, (value) => {
  if (!value) controlsOpen.value = false;
  emit("split", value);
});

// Before the DOM hides a pane (or the separator), see whether focus is in it; afterwards, give focus a visible home.
watch(
  [mainShown, sideShown, split],
  async () => {
    const active = document.activeElement;
    const lost =
      (!mainShown.value && mainPane.value?.contains(active) === true) ||
      (!sideShown.value && sidePane.value?.contains(active) === true) ||
      (!split.value && separator.value !== null && active === separator.value);
    if (!lost) return;
    await nextTick();
    const pane = mainShown.value ? mainPane.value : sidePane.value;
    // The owner may have placed focus there itself (UiListDetail returns it to the opener); leave it.
    if (pane?.contains(document.activeElement) === true) return;
    const target = pane?.querySelector<HTMLElement>("h1, h2, h3, h4, [role='heading']") ?? pane;
    if (!target) return;
    if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
    target.focus();
  },
  { flush: "pre" },
);
</script>

<template>
  <div ref="root" class="ui-split" :data-split="split" :data-dragging="dragging !== null">
    <div v-show="mainShown" :id="mainId" ref="mainPane" class="ui-split__pane" data-pane="main" :style="split ? { flex: `0 0 calc((100% - ${String(SEPARATOR)}px) * ${String(share)})` } : undefined">
      <slot name="main" :split="split" />
    </div>
    <!-- A focusable separator is the ARIA pattern for a resize handle (a widget with a value); tap opens sibling buttons. -->
    <div v-if="split" ref="bar" class="ui-split__bar">
      <div
        ref="separator"
        class="ui-split__separator"
        role="separator"
        aria-orientation="vertical"
        tabindex="0"
        :aria-label="text.splitResize"
        :title="text.splitResizeHint"
        :aria-controls="mainId"
        :aria-valuenow="percent(share)"
        :aria-valuemin="percent(lowest)"
        :aria-valuemax="percent(highest)"
        @keydown="onKeydown"
        @keydown.esc="onEscape"
        @pointerdown="onPointerdown"
        @click="onTap"
      />
      <div v-if="controlsOpen" class="ui-split__actions" role="group" :aria-label="text.splitResize" data-split-controls>
        <button type="button" class="ui-split__action" data-split-narrow :aria-label="`${text.splitResize}: -`" @click="stepSize(-1, true)" @keydown.esc="onEscape">−</button>
        <button type="button" class="ui-split__action" data-split-reset :aria-label="`${text.splitResize}: 50%`" @click="resetSize" @keydown.esc="onEscape">50%</button>
        <button type="button" class="ui-split__action" data-split-widen :aria-label="`${text.splitResize}: +`" @click="stepSize(1, true)" @keydown.esc="onEscape">+</button>
      </div>
    </div>
    <div v-if="!single" v-show="sideShown" ref="sidePane" class="ui-split__pane" data-pane="side">
      <slot name="side" :split="split" />
    </div>
  </div>
</template>
