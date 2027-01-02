<script setup lang="ts">
import { useFocusWhenRemoved } from "./shell/keepFocus";
import { onBeforeUnmount, onMounted, ref, useId, watch } from "vue";

import "./chart/chartFrame.css";
import { CHART_DEFAULT_HEIGHT, chartPlotHeight } from "./chart/fit";
import { useShellText } from "./shell/shellText";
import { sharedShortcuts, useKeyHints } from "./shell/shortcuts";

/**
 * The frame around a chart, for any chart library: a title row with "Fit to screen" and "Reset zoom" buttons, and the
 * plot box under it. The default slot is scoped with `{ width, height }`, the plot box size in px: draw the chart at
 * that size. `width` comes from a ResizeObserver on the plot box; `height` is `height` (default 320) while fit is off,
 * and with `v-model:fit` on it is the window height minus the frame's own title row and a 24 px margin, never under
 * 200 px and never taller than 0.75 of the width (`chartPlotHeight`). `zoomed` shows "Reset zoom", which emits `reset`:
 * the app resets its chart. Slots: `title` (replaces `title`), `toolbar` (extra buttons before the frame's own).
 * Keys, while focus is inside the frame and not in a text field, select or contenteditable: `f` toggles fit, `0` resets
 * the zoom (only while `zoomed`). The shortcut help lists
 * them, and its "single keys" switch turns them off. Texts: `chartLabel`, `chartFit`, `chartResetZoom` from `uiShellConfigKey`
 * (Ukrainian: "Графік", "Вмістити в екран", "Скинути масштаб").
 */
const props = withDefaults(defineProps<{ title?: string | undefined; fit?: boolean; zoomed?: boolean; height?: number }>(), {
  title: undefined,
  fit: false,
  zoomed: false,
  height: CHART_DEFAULT_HEIGHT,
});
const emit = defineEmits<{ "update:fit": [value: boolean]; reset: [] }>();
defineSlots<{
  default?: (scope: { width: number; height: number }) => unknown;
  title?: () => unknown;
  toolbar?: () => unknown;
}>();
const text = useShellText();
const titleId = useId();
const frame = ref<HTMLElement | null>(null);
const plot = ref<HTMLElement | null>(null);
const width = ref(0);
const plotH = ref(chartPlotHeight({ fit: props.fit, width: 0, windowHeight: 0, chrome: 0, height: props.height }));
let observer: ResizeObserver | null = null;

/** Re-measure the plot width and the height it should have; with fit on, the frame's chrome is its height without the plot. */
function measure(): void {
  const box = plot.value;
  if (box === null) return;
  width.value = Math.round(box.clientWidth);
  const chrome = frame.value === null ? 0 : frame.value.offsetHeight - box.offsetHeight;
  plotH.value = chartPlotHeight({ fit: props.fit, width: width.value, windowHeight: window.innerHeight, chrome, height: props.height });
}

function toggleFit(): void {
  emit("update:fit", !props.fit);
}

function reset(): void {
  emit("reset");
}

const chartName = (): string => props.title ?? text.chartLabel;
useKeyHints(() => {
  const group = chartName();
  return [
    { id: `chart:${group}:f`, group, label: text.chartFit, keys: ["f"] },
    { id: `chart:${group}:0`, group, label: text.chartResetZoom, keys: ["0"], when: () => props.zoomed },
  ];
});

function typing(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])') !== null;
}

/** The keys are a shortcut for the buttons, which stay the way to do it; the group itself takes no focus. */
function onKey(event: KeyboardEvent): void {
  if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented || typing(event.target) || !sharedShortcuts.singleKeys.value) return;
  if (event.key === "f") {
    event.preventDefault();
    toggleFit();
  } else if (event.key === "0" && props.zoomed) {
    event.preventDefault();
    reset();
  }
}

onMounted(() => {
  measure();
  if (typeof ResizeObserver !== "undefined" && plot.value !== null) {
    observer = new ResizeObserver(measure);
    observer.observe(plot.value);
  }
  // The window height is not the plot box's size, so fit to screen also listens to the window.
  window.addEventListener("resize", measure);
});

onBeforeUnmount(() => {
  observer?.disconnect();
  observer = null;
  window.removeEventListener("resize", measure);
});

watch(() => [props.fit, props.height, props.zoomed, props.title], measure, { flush: "post" });
// The reset button goes away with the zoom.
useFocusWhenRemoved(() => props.zoomed, () => frame.value);
</script>

<template>
  <div
    ref="frame"
    class="ui-chart"
    role="group"
    :aria-labelledby="title !== undefined || $slots.title ? titleId : undefined"
    :aria-label="title !== undefined || $slots.title ? undefined : text.chartLabel"
    :data-fit="fit"
    @keydown="onKey"
  >
    <div class="ui-chart__head">
      <span v-if="title !== undefined || $slots.title" :id="titleId" class="ui-chart__title"><slot name="title">{{ title }}</slot></span>
      <div class="ui-chart__tools">
        <slot name="toolbar" />
        <button type="button" class="ui-chart__btn" :aria-pressed="fit" aria-keyshortcuts="f" data-testid="chart-fit" @click="toggleFit">
          {{ text.chartFit }}
        </button>
        <button v-if="zoomed" type="button" class="ui-chart__btn" aria-keyshortcuts="0" data-testid="chart-reset" @click="reset">
          {{ text.chartResetZoom }}
        </button>
      </div>
    </div>
    <div ref="plot" class="ui-chart__plot" :style="{ height: `${plotH}px` }" data-testid="chart-plot">
      <slot :width="width" :height="plotH" />
    </div>
  </div>
</template>
