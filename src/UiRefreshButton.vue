<script setup lang="ts">
import { computed, useId } from "vue";

import "./shell/shell.css";
import { AUTO_REFRESH_OPTIONS, isAutoRefreshSeconds, useAutoRefresh } from "./shell/autoRefresh";
import type { AutoRefreshSeconds } from "./shell/autoRefresh";
import { fmt } from "./lists/listText";
import { relativeTime, useNow } from "./shell/relativeTime";
import { useShellText } from "./shell/shellText";

/**
 * A screen's "Refresh" button with an auto-refresh choice beside it (off, every minute, 10 minutes, hour). `storageKey`
 * names the screen: the choice is remembered per screen in this browser. `loading` sets `aria-busy`, disables the
 * button and pauses the timer, so requests never stack. The select is a native one: keyboard and phone pickers for free.
 * `updatedAt` (a date, timestamp or ISO string) adds "Updated 5 minutes ago", which ages by itself; `refreshOnVisible`
 * refreshes once when a hidden tab is shown again; `storageName` is the whole localStorage key of the choice.
 * With `v-model` the interval is the host's (for example `list.autoRefresh`, which a saved view keeps): the button then
 * shows and sets it but runs no timer, stores nothing and leaves the refreshing to the host. `error` stops the button's own
 * timer and shows "Auto-refresh paused" with a retry button until the next good refresh.
 * The `icon` slot puts an icon before the label; with `compact` the label becomes the button's `aria-label` and
 * `title` and only the icon shows (the icon slot is then needed, and the 44 px target stays).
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
  error?: boolean;
}>();
const emit = defineEmits<{ refresh: []; "update:modelValue": [seconds: AutoRefreshSeconds] }>();
const text = useShellText();
const id = useId();
// Decided once, in setup: a host that binds `v-model` owns the interval and the timer.
const controlled = props.modelValue !== undefined;
const own = controlled
  ? null
  : useAutoRefresh(props.storageKey, () => void emit("refresh"), {
      busy: () => props.loading === true || props.error === true,
      refreshOnVisible: props.refreshOnVisible === true,
      ...(props.storageName === undefined ? {} : { storageKey: props.storageName }),
    });
const seconds = computed(() => (own === null ? (isAutoRefreshSeconds(props.modelValue) ? props.modelValue : 0) : own.seconds.value));
const paused = computed(() => props.error === true && seconds.value !== 0);
const now = useNow();
const updated = computed(() => {
  if (props.updatedAt === null || props.updatedAt === undefined) return "";
  const date = new Date(props.updatedAt);
  if (Number.isNaN(date.getTime())) return "";
  return fmt(text.refreshUpdated, { when: relativeTime(date, document.documentElement.lang || undefined, now.value) });
});
const updatedTime = computed(() => {
  if (props.updatedAt === null || props.updatedAt === undefined) return undefined;
  const date = new Date(props.updatedAt);
  return Number.isNaN(date.getTime()) ? undefined : date;
});
const updatedTitle = computed(() => updatedTime.value?.toLocaleString(document.documentElement.lang || undefined));
const names: Record<AutoRefreshSeconds, string> = {
  0: text.autoRefreshOff,
  60: text.autoRefreshMinute,
  600: text.autoRefreshTenMinutes,
  3600: text.autoRefreshHour,
};

function pick(event: Event): void {
  const value = Number((event.target as HTMLSelectElement).value);
  if (!isAutoRefreshSeconds(value)) return;
  if (own === null) emit("update:modelValue", value);
  else own.choose(value);
}
</script>

<template>
  <div class="ui-refresh">
    <button
      type="button"
      class="ui-btn"
      :class="{ 'ui-refresh__btn--compact': compact === true }"
      :disabled="loading === true"
      :aria-busy="loading === true"
      :aria-label="compact === true ? (label ?? text.refresh) : undefined"
      :title="compact === true ? (label ?? text.refresh) : undefined"
      @click="emit('refresh')"
    >
      <slot name="icon" />
      <span v-if="compact !== true || $slots.icon === undefined">{{ label ?? text.refresh }}</span>
    </button>
    <time
      v-if="updated !== '' && updatedTime !== undefined"
      class="ui-refresh__updated"
      data-testid="refresh-updated"
      :datetime="updatedTime.toISOString()"
      :title="updatedTitle"
      >{{ updated }}</time
    >
    <span v-if="paused" class="ui-refresh__paused" role="status" data-testid="refresh-paused">
      <span>{{ text.autoRefreshPaused }}</span>
      <button type="button" class="ui-btn" data-testid="refresh-retry" @click="emit('refresh')">{{ text.autoRefreshRetry }}</button>
    </span>
    <label class="ui-refresh__label" :for="id">
      <span>{{ text.autoRefresh }}</span>
      <select :id="id" class="ui-refresh__select" :value="seconds" @change="pick">
        <option v-for="option in AUTO_REFRESH_OPTIONS" :key="option" :value="option">{{ names[option] }}</option>
      </select>
    </label>
  </div>
</template>
