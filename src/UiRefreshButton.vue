<script setup lang="ts">
import { held } from "./shell/keepFocus";
import { computed, ref, useId, watch } from "vue";

import "./shell/shell.css";
import "./actions.css";
import { AUTO_REFRESH_OPTIONS, isAutoRefreshSeconds, useAutoRefresh } from "./shell/autoRefresh";
import { useUiIcons } from "./icons";
import type { AutoRefreshSeconds } from "./shell/autoRefresh";
import { fmt } from "./lists/listText";
import { relativeTime, toInstant, useNow } from "./shell/relativeTime";
import { useShellText } from "./shell/shellText";

/**
 * A screen's "Refresh" button with an auto-refresh choice beside it (off, every minute, 10 minutes, hour). `storageKey`
 * names the screen: the choice is remembered per screen in this browser. `loading` sets `aria-busy` and `aria-disabled` on the
 * button (it keeps the focus and ignores presses) and pauses the timer, so requests never stack. The select is a native one: keyboard and phone pickers for free.
 * `updatedAt` (a date, timestamp or ISO string) adds "Updated 5 minutes ago" in a `<time>` whose `title` is the full
 * date and time; it ages by itself. `refreshOnVisible`
 * refreshes once when a hidden tab is shown again; `storageName` is the whole localStorage key of the choice.
 * `v-model` is the interval in seconds (0 is off): with it the component only shows and changes the value, and the
 * app does the polling (`useList`'s `autoRefresh` ref, which is part of a saved view, or `useAutoRefresh`); without it
 * the component polls itself and remembers the choice. A refresh the user starts is announced politely as "Updated
 * 12:41" (never on a timer tick). The refresh icon stands before the label (the `icon` slot replaces it); with `compact` the label becomes the
 * button's `aria-label` and `title` and only the icon shows (the 44 px target stays).
 */
const props = defineProps<{
  loading?: boolean;
  storageKey: string;
  label?: string | undefined;
  updatedAt?: Date | string | number | null | undefined;
  refreshOnVisible?: boolean;
  storageName?: string | undefined;
  compact?: boolean;
  modelValue?: number | undefined;
}>();
const emit = defineEmits<{ refresh: []; "update:modelValue": [seconds: number] }>();
const text = useShellText();
const resolve = useUiIcons();
const icon = computed(() => resolve("refresh"));
const id = useId();
// Controlled (`v-model`): no timer and no storage here, the app owns both.
const own =
  props.modelValue === undefined
    ? useAutoRefresh(props.storageKey, () => void emit("refresh"), {
        busy: () => props.loading === true,
        refreshOnVisible: props.refreshOnVisible === true,
        ...(props.storageName === undefined ? {} : { storageKey: props.storageName }),
      })
    : undefined;
const seconds = computed(() => own?.seconds.value ?? props.modelValue ?? 0);
const announced = ref("");
let manual = false;
const clock = (date: Date): string => date.toLocaleTimeString(document.documentElement.lang || undefined, { hour: "2-digit", minute: "2-digit" });
watch(
  () => props.updatedAt,
  (value) => {
    if (!manual || value === null || value === undefined) return;
    manual = false;
    const date = toInstant(value);
    announced.value = Number.isNaN(date.getTime()) ? "" : fmt(text.refreshUpdated, { when: clock(date) });
  },
);
function click(): void {
  manual = true;
  announced.value = "";
  emit("refresh");
}
const now = useNow();
const updated = computed(() => {
  if (props.updatedAt === null || props.updatedAt === undefined) return undefined;
  const date = toInstant(props.updatedAt);
  if (Number.isNaN(date.getTime())) return undefined;
  const locale = document.documentElement.lang || undefined;
  return {
    text: fmt(text.refreshUpdated, { when: relativeTime(date, locale, now.value) }),
    datetime: date.toISOString(),
    title: date.toLocaleString(locale, { dateStyle: "medium", timeStyle: "medium" }),
  };
});
const names: Record<AutoRefreshSeconds, string> = {
  0: text.autoRefreshOff,
  60: text.autoRefreshMinute,
  600: text.autoRefreshTenMinutes,
  3600: text.autoRefreshHour,
};

function pick(event: Event): void {
  const value = Number((event.target as HTMLSelectElement).value);
  if (!isAutoRefreshSeconds(value)) return;
  own?.choose(value);
  emit("update:modelValue", value);
}
</script>

<template>
  <div class="ui-refresh">
    <button
      type="button"
      class="ui-btn"
      :class="{ 'ui-refresh__btn--compact': compact === true }"
      v-bind="held(loading === true)"
      :aria-busy="loading === true"
      :aria-label="compact === true ? (label ?? text.refresh) : undefined"
      :title="compact === true ? (label ?? text.refresh) : undefined"
      @click="click"
    >
      <slot name="icon"><svg v-if="icon !== ''" class="ui-action__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="icon" /></svg></slot>
      <span v-if="compact !== true || ($slots.icon === undefined && icon === '')">{{ label ?? text.refresh }}</span>
    </button>
    <time v-if="updated !== undefined" class="ui-refresh__updated" data-testid="refresh-updated" :datetime="updated.datetime" :title="updated.title">{{ updated.text }}</time>
    <span class="ui-refresh__live" role="status" data-testid="refresh-live">{{ announced }}</span>
    <label class="ui-refresh__label" :for="id">
      <span>{{ text.autoRefresh }}</span>
      <select :id="id" class="ui-refresh__select" :value="seconds" @change="pick">
        <option v-for="option in AUTO_REFRESH_OPTIONS" :key="option" :value="option">{{ names[option] }}</option>
      </select>
    </label>
  </div>
</template>
