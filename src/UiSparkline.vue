<script setup lang="ts">
import { computed } from "vue";

import "./sparkline.css";
import { useShellText } from "./shell/shellText";

/**
 * A small trend line, for the `caption` slot of a plain `UiStatCard`. The picture is hidden from assistive technology;
 * the same points are a visually hidden table named by `label`. A `null` value (a day without data) is a gap in the
 * line and "no data" in the table, never 0. A point between two gaps is a dot, and the last value has one too.
 * The line takes the text colour; set `--ui-sparkline-height` to change its height (default 2rem).
 * Do not put it in an interactive card: a table is not allowed inside a link or button.
 */
const props = defineProps<{
  /** What the line shows, with its period: "Orders per day, last 14 days". Names the table. */
  label: string;
  /** In time order, one per step of the period, gaps included. */
  points: readonly { label: string; value: number | null }[];
  /** How a value reads in the table. */
  format?: ((value: number) => string) | undefined;
}>();
const text = useShellText();

const WIDTH = 100;
const HEIGHT = 24;
const PAD = 2;

const drawing = computed(() => {
  const values = props.points.map((point) => (point.value === null || !Number.isFinite(point.value) ? null : point.value));
  const known = values.filter((value): value is number => value !== null);
  const low = Math.min(...known);
  const span = Math.max(...known) - low;
  const step = values.length > 1 ? (WIDTH - 2 * PAD) / (values.length - 1) : 0;
  const x = (index: number): number => (values.length > 1 ? PAD + index * step : WIDTH / 2);
  const y = (value: number): number => (span === 0 ? HEIGHT / 2 : HEIGHT - PAD - ((value - low) / span) * (HEIGHT - 2 * PAD));
  const runs: string[][] = [[]];
  let last: string | undefined;
  for (const [index, value] of values.entries()) {
    if (value === null) {
      runs.push([]);
      continue;
    }
    last = `${x(index).toFixed(2)} ${y(value).toFixed(2)}`;
    runs.at(-1)?.push(last);
  }
  return {
    lines: runs.filter((run) => run.length > 1).map((run) => `M${run.join(" L")}`),
    // A zero-length segment with a round cap stays a circle when the picture is stretched.
    dots: [...new Set([...runs.filter((run) => run.length === 1).flat(), ...(last === undefined ? [] : [last])])].map((at) => `M${at}h0`),
  };
});

function shown(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return text.sparklineNoData;
  return props.format === undefined ? String(value) : props.format(value);
}
</script>

<template>
  <span class="ui-sparkline">
    <svg class="ui-sparkline__picture" :viewBox="`0 0 ${WIDTH} ${HEIGHT}`" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path v-for="line in drawing.lines" :key="line" class="ui-sparkline__line" :d="line" />
      <path v-for="dot in drawing.dots" :key="dot" class="ui-sparkline__dot" :d="dot" />
    </svg>
    <table class="ui-sparkline__data">
      <caption>{{ label }}</caption>
      <tbody>
        <tr v-for="(point, index) in points" :key="index">
          <th scope="row">{{ point.label }}</th>
          <td>{{ shown(point.value) }}</td>
        </tr>
      </tbody>
    </table>
  </span>
</template>
