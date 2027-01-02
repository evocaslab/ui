<script setup lang="ts">
import { computed, nextTick, ref, useId, useTemplateRef, watch } from "vue";

import "./layouts/split.css";
import { useRoom } from "./layouts/useRoom";
import { useShellText } from "./shell/shellText";
import { usePersistedRef } from "./usePersistedRef";

/**
 * Two panes, `main` and `side`, side by side only when both minimums fit the component's own box; otherwise one of them
 * shows (`show`), and the other stays mounted, so it keeps its state. A separator between them is dragged, or focused
 * and moved with the arrow keys (Shift: bigger steps), Home and End (the limits) and Delete (the default size). The
 * size is the main pane's share of the room; with `persistKey` it is kept as `ui.split.<key>.v1` in `storage`
 * (default: the browser's). When a narrower box hides the pane that had focus, focus moves to the first heading of the
 * pane that stays. `persistKey` and `storage` are read once at setup. Both slots get `{ split }`, and `split` is
 * emitted when it changes. With `single` there is no side pane for now: the main pane takes the room and keeps its
 * state, so a page can add and drop the side without remounting. Texts: `splitResize`, `splitResizeHint` from
 * `uiShellConfigKey`.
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

const text = useShellText();
const mainId = useId();
const root = useTemplateRef<HTMLElement>("root");
const mainPane = useTemplateRef<HTMLElement>("mainPane");
const sidePane = useTemplateRef<HTMLElement>("sidePane");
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

const available = computed(() => Math.max(1, (room.value ?? 0) - SEPARATOR));
const lowest = computed(() => props.mainMin / available.value);
const highest = computed(() => 1 - props.sideMin / available.value);
const clamp = (share: number): number => Math.min(highest.value, Math.max(lowest.value, share));
const share = computed(() => clamp(dragging.value ?? stored.value ?? DEFAULT_SHARE));
const percent = (value: number): number => Math.round(value * 100);

const isRtl = (element: Element): boolean => getComputedStyle(element).direction === "rtl";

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
  event.preventDefault();
  handle.setPointerCapture(event.pointerId);
  handle.focus();
  const move = (next: PointerEvent): void => {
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

watch(split, (value) => {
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
    <!-- A focusable separator is the ARIA pattern for a resize handle (a widget with a value). -->
    <div
      v-if="split"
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
      @pointerdown="onPointerdown"
    />
    <div v-if="!single" v-show="sideShown" ref="sidePane" class="ui-split__pane" data-pane="side">
      <slot name="side" :split="split" />
    </div>
  </div>
</template>
