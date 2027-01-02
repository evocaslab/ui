<script setup lang="ts">
import { held } from "./shell/keepFocus";
import { computed, ref, useId, watch } from "vue";

import "./chart/chart.css";
import ChartSizeSink from "./chart/ChartSizeSink";
import { placeTip, renderChart, type ChartPoint, type ChartRow, type ChartSpec } from "./chart/core";
import { useShellText } from "./shell/shellText";
import { sharedShortcuts, useKeyHints } from "./shell/shortcuts";
import UiChartFrame from "./UiChartFrame.vue";

/**
 * A small accessible chart (bar, grouped bar, stacked bar, stacked area, line, scatter, time series) drawn by the chart core (`renderChart`) inside
 * `UiChartFrame`: `spec` and `rows` in, an SVG plus a data table out. Colours are the `--ui-chart-1` ... `--ui-chart-8`
 * tokens. With several series the legend buttons in the title row show and hide a series (aria-pressed). Pointer: hover
 * shows a tooltip; on a time axis drag across the plot to zoom to that range. Keyboard, while the plot has focus: Left and
 * Right move along a series, Up and Down switch series, Home and End jump to the ends, Escape clears; on a time axis `+`
 * and `-` zoom, Shift + Left and Right pan; the frame's `f` and `0` keys still work. The point under focus is read out
 * in a polite live region, and the same data is a table under "Data table". Above `POINT_BUDGET` marks the core warns
 * (event `warnings`): aggregate, or use a canvas library. A blank value is a gap, never 0; `spec.x.every: "day"` also
 * treats a day without a row as one, and `spec.unfinished` marks today. `labels` overrides the texts of its own
 * (`plot`, `table`, `none`, `noData`, `unfinished`); the buttons use `uiShellConfigKey` texts (`chartFit`, `chartResetZoom`, `zoomIn`, `zoomOut`).
 */
const props = withDefaults(
  defineProps<{
    spec: ChartSpec;
    rows: readonly ChartRow[];
    height?: number;
    labels?: Partial<{ plot: string; table: string; none: string; noData: string; unfinished: string }>;
  }>(),
  { height: 320, labels: () => ({}) },
);
const emit = defineEmits<{ warnings: [messages: string[]] }>();
const text = useShellText();
const uid = useId();
const fit = ref(false);
const size = ref({ width: 0, height: 0 });
const hidden = ref<string[]>([]);
const xRange = ref<[number, number] | null>(null);
// The focused point by its row, not its place among the visible points: zoom and pan change those.
const active = ref<{ series: string; row: number } | null>(null);
const hovered = ref(false);
const drag = ref<{ from: number; to: number } | null>(null);
const area = ref<HTMLElement | null>(null);

const plotLabel = computed(() => props.labels.plot ?? `${props.spec.title}. Arrow keys move between points.`);
const tableLabel = computed(() => props.labels.table ?? "Data table");
const noneLabel = computed(() => props.labels.none ?? "No data to show.");

const result = computed(() =>
  size.value.width > 0
    ? renderChart(props.spec, props.rows, {
        width: size.value.width,
        height: size.value.height,
        hidden: hidden.value,
        legend: "none",
        interactive: true,
        idPrefix: uid,
        words: {
          ...(props.labels.noData === undefined ? {} : { noData: props.labels.noData }),
          ...(props.labels.unfinished === undefined ? {} : { unfinished: props.labels.unfinished }),
        },
        ...(xRange.value === null ? {} : { xRange: xRange.value }),
      })
    : null,
);
const legend = computed(() => {
  // The legend does not depend on the size: names and colours come from the data.
  const names: string[] = [];
  const field = props.spec.series;
  if (field === undefined) return [];
  for (const row of props.rows) {
    const name = String(row[field] ?? "");
    if (!names.includes(name)) names.push(name);
  }
  return names.map((series, i) => ({ series, colour: `var(--ui-chart-${String(i + 1)}, ${FALLBACKS[i % FALLBACKS.length] ?? "#0072b2"})`, hidden: hidden.value.includes(series) }));
});
const FALLBACKS = ["#0072b2", "#c44e00", "#00875f", "#b5499c", "#6f55c0", "#8a6d00", "#1b7f9c", "#a33a3a"] as const;
const bySeries = computed(() => {
  const map = new Map<string, ChartPoint[]>();
  for (const p of result.value?.points ?? []) {
    const list = map.get(p.series);
    if (list === undefined) map.set(p.series, [p]);
    else list.push(p);
  }
  return map;
});
const activePoint = computed(() => {
  const a = active.value;
  return a === null ? undefined : bySeries.value.get(a.series)?.find((p) => p.row === a.row);
});
const timeAxis = computed(() => props.spec.x.type === "time");
const zoomed = computed(() => xRange.value !== null);

// The word of a shaded band under the pointer, shown in the same box as a point.
const band = ref<Pick<ChartPoint, "px" | "py" | "label"> | null>(null);
watch(result, (r) => {
  band.value = null;
  if (r !== null) emit("warnings", r.warnings);
});
watch(
  () => [props.spec, props.rows],
  () => {
    hidden.value = [];
    xRange.value = null;
    active.value = null;
  },
);

function onSize(width: number, height: number): void {
  size.value = { width, height };
}

function toggle(series: string): void {
  hidden.value = hidden.value.includes(series) ? hidden.value.filter((s) => s !== series) : [...hidden.value, series];
  active.value = null;
}

function resetZoom(): void {
  xRange.value = null;
}

function setRange(lo: number, hi: number): void {
  const whole = result.value?.xDomain;
  if (whole === undefined) return;
  const minSpan = Math.max((whole[1] - whole[0]) / 200, 1);
  let a = lo;
  let b = hi;
  if (b - a < minSpan) {
    const mid = (a + b) / 2;
    a = mid - minSpan / 2;
    b = mid + minSpan / 2;
  }
  // As wide as the data or wider is the whole range, wherever it is centred.
  if (b - a >= whole[1] - whole[0]) {
    xRange.value = null;
    return;
  }
  const span = b - a;
  if (a < whole[0]) [a, b] = [whole[0], whole[0] + span];
  if (b > whole[1]) [a, b] = [whole[1] - span, whole[1]];
  xRange.value = [a, b];
}

function zoomBy(factor: number): void {
  const shown = result.value?.xShown;
  if (shown === undefined || !timeAxis.value) return;
  const centre = activePoint.value === undefined ? (shown[0] + shown[1]) / 2 : xAt(activePoint.value.px);
  const half = ((shown[1] - shown[0]) / 2) * factor;
  setRange(centre - half, centre + half);
}

function pan(direction: number): void {
  const range = xRange.value;
  if (range === null) return;
  const step = (range[1] - range[0]) * 0.25 * direction;
  setRange(range[0] + step, range[1] + step);
}

/** The x value (ms for a time axis) under a pixel column of the plot. */
function xAt(pixel: number): number {
  const r = result.value;
  const shown = r?.xShown;
  if (r === null || shown === undefined) return 0;
  return shown[0] + ((pixel - r.plot.left) / r.plot.width) * (shown[1] - shown[0]);
}

function step(dx: number, dy: number): void {
  const names = [...bySeries.value.keys()];
  const first = names[0];
  if (first === undefined) return;
  const cur = active.value;
  const list = cur === null ? [] : (bySeries.value.get(cur.series) ?? []);
  const at = list.findIndex((p) => p.row === cur?.row);
  const from = list[at];
  // No point yet, or it is out of view: start at the first series shown.
  if (cur === null || from === undefined) {
    focusPoint(first, bySeries.value.get(first)?.[0]);
    return;
  }
  if (dy !== 0) {
    const next = names[(names.indexOf(cur.series) + dy + names.length) % names.length] ?? first;
    let best: ChartPoint | undefined;
    for (const p of bySeries.value.get(next) ?? []) {
      if (best === undefined || Math.abs(p.px - from.px) < Math.abs(best.px - from.px)) best = p;
    }
    focusPoint(next, best);
    return;
  }
  focusPoint(cur.series, list[Math.min(Math.max(at + dx, 0), list.length - 1)]);
}

function focusPoint(series: string, point: ChartPoint | undefined): void {
  active.value = point === undefined ? null : { series, row: point.row };
}

const NAV: Record<string, readonly [number, number]> = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] };

function jump(toEnd: boolean): void {
  const series = active.value?.series ?? [...bySeries.value.keys()][0];
  if (series === undefined) return;
  focusPoint(series, bySeries.value.get(series)?.at(toEnd ? -1 : 0));
}

/** Run the chart key `k`; false when it is not one of ours, so the browser keeps it. */
function handleKey(k: string, shift: boolean): boolean {
  const dir = NAV[k];
  if (dir !== undefined) {
    if (!shift || dir[1] !== 0) step(dir[0], dir[1]);
    else if (zoomed.value) pan(dir[0]);
    else return false;
    return true;
  }
  if (k === "Home" || k === "End") jump(k === "End");
  else if (k === "Escape") active.value = null;
  else if (timeAxis.value && (k === "+" || k === "=")) zoomBy(0.5);
  else if (timeAxis.value && k === "-") zoomBy(2);
  else return false;
  return true;
}

useKeyHints(() => {
  const group = props.spec.title;
  const hint = (id: string, label: string, keys: string[]) => ({ id: `chart:${group}:${id}`, group, label, keys });
  return [
    hint("move", text.chartMovePoints, ["←", "→", "↑", "↓"]),
    hint("ends", text.chartEndPoints, ["Home", "End"]),
    hint("hide", text.chartHidePoint, ["Esc"]),
    ...(timeAxis.value ? [hint("in", text.zoomIn, ["+"]), hint("out", text.zoomOut, ["-"]), { ...hint("pan", text.chartPan, ["shift+←", "shift+→"]), when: () => zoomed.value }] : []),
  ];
});

function onKey(event: KeyboardEvent): void {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  band.value = null;
  // "+" and "-" type a character, so the help's "single keys" switch turns them off.
  if (event.key.length === 1 && !sharedShortcuts.singleKeys.value) return;
  if (handleKey(event.key, event.shiftKey)) event.preventDefault();
}

function localX(event: PointerEvent): number {
  return event.clientX - (area.value?.getBoundingClientRect().left ?? 0);
}

function localY(event: PointerEvent): number {
  return event.clientY - (area.value?.getBoundingClientRect().top ?? 0);
}

function nearest(x: number, y: number): { series: string; row: number } | null {
  let best: { series: string; row: number } | null = null;
  let bestD = 24 * 24;
  for (const [series, list] of bySeries.value) {
    for (const p of list) {
      const d = (p.px - x) ** 2 + (p.py - y) ** 2;
      if (d <= bestD) {
        bestD = d;
        best = { series, row: p.row };
      }
    }
  }
  return best;
}

function onMove(event: PointerEvent): void {
  hovered.value = true;
  if (drag.value !== null) {
    drag.value = { from: drag.value.from, to: localX(event) };
    return;
  }
  active.value = nearest(localX(event), localY(event));
  const word = active.value === null && event.target instanceof Element ? event.target.getAttribute("data-word") : null;
  band.value = word === null ? null : { px: localX(event), py: localY(event), label: word };
}

function onLeave(): void {
  hovered.value = false;
  band.value = null;
  if (drag.value === null && document.activeElement !== area.value) active.value = null;
}

function onDown(event: PointerEvent): void {
  if (!timeAxis.value || event.button !== 0 || event.pointerType === "touch") return;
  drag.value = { from: localX(event), to: localX(event) };
  area.value?.setPointerCapture(event.pointerId);
}

function onUp(): void {
  const d = drag.value;
  drag.value = null;
  if (d === null || Math.abs(d.to - d.from) < 8) return;
  setRange(xAt(Math.min(d.from, d.to)), xAt(Math.max(d.from, d.to)));
}

const readout = computed(() => activePoint.value?.label ?? "");
const tipped = computed(() => activePoint.value ?? band.value);
const tipBox = ref<HTMLElement | null>(null);
const tipStyle = ref<{ left?: string; top?: string }>({});
// The box is placed by its own size, so after it is in the page with its text and before the next paint.
watch(
  [tipped, tipBox],
  () => {
    const p = tipped.value;
    const box = tipBox.value;
    const plot = area.value;
    if (p === null || box === null || plot === null) return;
    const at = placeTip(p, { width: box.offsetWidth, height: box.offsetHeight }, { width: plot.clientWidth, height: plot.clientHeight });
    tipStyle.value = { left: `${String(at.left)}px`, top: `${String(at.top)}px` };
  },
  { flush: "post" },
);
const selection = computed(() => (drag.value === null ? null : { x: Math.min(drag.value.from, drag.value.to), w: Math.abs(drag.value.to - drag.value.from) }));
</script>

<template>
  <div class="ui-chart-root">
    <UiChartFrame v-model:fit="fit" :title="spec.title" :zoomed="zoomed" :height="height" @reset="resetZoom">
      <template #toolbar>
        <button
          v-for="item in legend"
          :key="item.series"
          type="button"
          class="ui-chart__btn"
          :aria-pressed="!item.hidden"
          data-testid="chart-legend"
          @click="toggle(item.series)"
        >
          <span class="ui-chart-swatch" :style="{ background: item.colour }" aria-hidden="true"></span><span class="ui-chart-name">{{ item.series }}</span>
        </button>
        <template v-if="timeAxis">
          <button type="button" class="ui-chart__btn" aria-keyshortcuts="+" data-testid="chart-zoom-in" @click="zoomBy(0.5)">{{ text.zoomIn }}</button>
          <button type="button" class="ui-chart__btn" aria-keyshortcuts="-" data-testid="chart-zoom-out" v-bind="held(!zoomed)" @click="zoomBy(2)">{{ text.zoomOut }}</button>
        </template>
      </template>
      <template #default="{ width, height: plotHeight }">
        <ChartSizeSink :width="width" :height="plotHeight" @size="onSize" />
        <!-- A focusable plot: the keys of the chart (arrows, Home, End, Escape, +, -) belong to it. -->
        <div
          v-if="result !== null && rows.length > 0"
          ref="area"
          class="ui-chart-area"
          role="application"
          tabindex="0"
          :aria-label="plotLabel"
          :aria-describedby="`${uid}-readout`"
          data-testid="chart-area"
          @keydown="onKey"
          @pointermove="onMove"
          @pointerleave="onLeave"
          @pointerdown="onDown"
          @pointerup="onUp"
          @pointercancel="drag = null"
          @blur="active = hovered ? active : null"
        >
          <!-- omma:ignore vue-v-html the markup comes from renderChart, which escapes every title, label and cell -->
          <div v-html="result.svg"></div> <!-- eslint-disable-line vue/no-v-html -- renderChart escapes every title, label and cell -->
          <svg class="ui-chart-overlay" :width="width" :height="plotHeight" aria-hidden="true" focusable="false">
            <circle v-if="activePoint !== undefined" :cx="activePoint.px" :cy="activePoint.py" r="9" fill="none" stroke="currentColor" stroke-width="2" data-testid="chart-focus" />
            <rect
              v-if="selection !== null"
              :x="selection.x"
              :y="result.plot.top"
              :width="selection.w"
              :height="result.plot.height"
              fill="currentColor"
              fill-opacity="0.15"
              stroke="currentColor"
              stroke-dasharray="4 2"
            />
          </svg>
          <div v-if="tipped !== null" ref="tipBox" class="ui-chart-tip" :style="tipStyle" aria-hidden="true" data-testid="chart-tip">{{ tipped.label }}</div>
        </div>
        <p v-else-if="rows.length === 0" class="ui-chart-readout">{{ noneLabel }}</p>
      </template>
    </UiChartFrame>
    <p :id="`${uid}-readout`" class="ui-chart-readout" role="status" aria-live="polite" data-testid="chart-readout">{{ readout }}</p>
    <details v-if="result !== null && rows.length > 0" class="ui-chart-data">
      <summary>{{ tableLabel }}</summary>
      <!-- omma:ignore vue-v-html the table comes from renderChart, which escapes every cell -->
      <div v-html="result.table"></div> <!-- eslint-disable-line vue/no-v-html -- renderChart escapes every cell -->
    </details>
  </div>
</template>
