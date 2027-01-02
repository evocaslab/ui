<script setup lang="ts">
import { computed, ref } from "vue";

import { describeDateRange, fmt, useListText } from "../lists/listText";
import { DEFAULT_DATE_PRESETS, resolveDateRange } from "../lists/relativeDates";
import { useShellText } from "../shell/shellText";

import type { DashboardPeriod } from "./period";

/** The dashboard's period and comparison: the list date filter's presets and custom dates, and the days they mean. */
const props = defineProps<{ period: DashboardPeriod; presets?: readonly string[] | undefined }>();
const emit = defineEmits<{ period: [token: string]; compare: [on: boolean] }>();
const text = useShellText();
const listText = useListText();

const CUSTOM = "custom";
const PARTS = [0, 1] as const;
const custom = computed(() => props.period.token.includes(".."));
// A token from the address or a saved dashboard that the bar does not offer stays visible.
const options = computed(() => {
  const offered = props.presets ?? DEFAULT_DATE_PRESETS;
  return custom.value || offered.includes(props.period.token) ? offered : [...offered, props.period.token];
});
/** A range typed but not yet usable; it belongs to the token it was typed over. */
const draft = ref<{ over: string; parts: [string, string] }>();
const parts = computed<[string, string]>(() => {
  if (draft.value?.over === props.period.token) return draft.value.parts;
  const [from = "", to = ""] = props.period.token.split("..");
  return [from, to];
});
const valueOf = (event: Event): string => (event.target as HTMLInputElement).value; // reason: bound to inputs and a select
const checkedOf = (event: Event): boolean => (event.target as HTMLInputElement).checked; // reason: bound to a checkbox

function pick(event: Event): void {
  const value = valueOf(event);
  emit("period", value === CUSTOM ? `${props.period.from}..${props.period.to}` : value);
}

function setPart(part: 0 | 1, value: string): void {
  const next: [string, string] = [...parts.value];
  next[part] = value;
  const token = next.join("..");
  if (resolveDateRange(token, { today: props.period.to }) === undefined) draft.value = { over: props.period.token, parts: next };
  else {
    draft.value = undefined;
    emit("period", token);
  }
}

const span = (range: { from: string; to: string }): string => (range.from === range.to ? range.from : `${range.from} – ${range.to}`);
</script>

<template>
  <div class="ui-dashboard__period" role="group" :aria-label="text.dashboardPeriod">
    <label>
      {{ text.dashboardPeriod }}
      <select data-period :value="custom ? CUSTOM : period.token" @change="pick">
        <option v-for="token in options" :key="token" :value="token">{{ describeDateRange(token, listText) }}</option>
        <option :value="CUSTOM">{{ listText.dateCustom }}</option>
      </select>
    </label>
    <template v-if="custom">
      <label v-for="part in PARTS" :key="part">
        {{ part === 0 ? listText.dateFrom : listText.dateTo }}
        <input type="date" :value="parts[part]" @change="setPart(part, valueOf($event))" />
      </label>
    </template>
    <label>
      <input type="checkbox" data-compare :checked="period.compare !== undefined" @change="emit('compare', checkedOf($event))" />
      {{ text.dashboardCompare }}
    </label>
    <p class="ui-dashboard__days">
      {{ span(period) }}
      <template v-if="period.compare !== undefined">· {{ fmt(text.dashboardComparedWith, { days: span(period.compare) }) }}</template>
    </p>
  </div>
</template>
