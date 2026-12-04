<script setup lang="ts">
import { computed, ref, useId, watch } from "vue";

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
 * The `icon` slot puts an icon before the label; with `compact` the label becomes the button's `aria-label` and
 * `title` and only the icon shows (the icon slot is then needed, and the 44 px target stays).
 * `v-model:seconds` hands the choice to the parent (a list's `list.autoRefresh`, which is saved in its views): the
 * component then reads and writes no storage and runs no timer, the parent owns both; decided when it is created.
 * `paused` (the last refresh failed) shows a note and a "Try again" button that emits `refresh`, and holds the timer.
 * The "Updated ..." text ages silently; a polite status announces it only when `updatedAt` changes, never per minute.
 */
const props = defineProps<{
  loading?: boolean;
  paused?: boolean;
  /** The chosen interval in seconds (off is 0); bind it with `v-model:seconds` to own the choice. */
  seconds?: number | undefined;
  storageKey: string;
  label?: string | undefined;
  updatedAt?: Date | string | number | null | undefined;
  refreshOnVisible?: boolean;
  storageName?: string | undefined;
  compact?: boolean;
}>();
const emit = defineEmits<{ refresh: []; "update:seconds": [value: number] }>();
const text = useShellText();
const id = useId();
const controlled = props.seconds !== undefined;
const own = controlled
  ? undefined
  : useAutoRefresh(props.storageKey, () => void emit("refresh"), {
      busy: () => props.loading === true || props.paused === true,
      refreshOnVisible: props.refreshOnVisible === true,
      ...(props.storageName === undefined ? {} : { storageKey: props.storageName }),
    });
const current = computed(() => props.seconds ?? own?.seconds.value ?? 0);
const now = useNow();
function updatedText(at: number): string {
  if (props.updatedAt === null || props.updatedAt === undefined) return "";
  const date = new Date(props.updatedAt);
  if (Number.isNaN(date.getTime())) return "";
  return fmt(text.refreshUpdated, { when: relativeTime(date, document.documentElement.lang || undefined, at) });
}
const updated = computed(() => updatedText(now.value));
// What the polite status says: set when `updatedAt` changes, so the ageing text is never announced.
const announced = ref(updatedText(Date.now()));
watch(
  () => props.updatedAt,
  () => void (announced.value = updatedText(Date.now())),
);
const names: Record<AutoRefreshSeconds, string> = {
  0: text.autoRefreshOff,
  60: text.autoRefreshMinute,
  600: text.autoRefreshTenMinutes,
  3600: text.autoRefreshHour,
};

function pick(event: Event): void {
  const value = Number((event.target as HTMLSelectElement).value);
  if (!isAutoRefreshSeconds(value)) return;
  if (own === undefined) emit("update:seconds", value);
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
    <span v-if="updated !== ''" class="ui-refresh__updated" data-testid="refresh-updated" aria-hidden="true">{{ updated }}</span>
    <span class="ui-refresh__status" role="status">{{ announced }}</span>
    <span v-if="paused === true" class="ui-refresh__paused" data-testid="refresh-paused">
      <span>{{ text.refreshPaused }}</span>
      <button type="button" class="ui-btn" :disabled="loading === true" @click="emit('refresh')">{{ text.retry }}</button>
    </span>
    <label class="ui-refresh__label" :for="id">
      <span>{{ text.autoRefresh }}</span>
      <select :id="id" class="ui-refresh__select" :value="current" @change="pick">
        <option v-for="option in AUTO_REFRESH_OPTIONS" :key="option" :value="option">{{ names[option] }}</option>
      </select>
    </label>
  </div>
</template>
