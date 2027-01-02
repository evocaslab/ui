<script setup lang="ts">
import { held, useFocusWhenRemoved } from "./shell/keepFocus";
import { computed, getCurrentScope, onScopeDispose, ref, useId, useTemplateRef } from "vue";

import "./activity/activity.css";
import { DEFAULT_ACTIVITY_LABELS } from "./activity/activityLabels";
import type { ActivityLogLabels } from "./activity/activityLabels";
import { activityText } from "./activity/activityLog";
import type { ActivityEntry, ActivityLevel } from "./activity/activityLog";
import { ICON_CHECK, ICON_ERROR, ICON_INFO, ICON_WARNING } from "./activity/icons";
import { fmt } from "./lists/listText";
import { copyText } from "./shell/clipboard";

/**
 * What the app did, newest first: each entry shows its level as a word and an icon, the time, the source, the message,
 * and the technical detail under a Details disclosure. A level filter (a radio group with counts), Copy log (the
 * filtered entries as text for a bug report), Dismiss all errors while any is open, and Clear with `clearable`. An open
 * error has a thick bar and its own Dismiss button; dismissed errors stay in the log. Not a live region: pair it with
 * `UiStatusBar`, which announces. Feed it `createActivityLog().entries`; the events tell the store what to change.
 */
const props = defineProps<{
  entries: readonly ActivityEntry[];
  labels?: Partial<ActivityLogLabels> | undefined;
  locale?: string | undefined;
  clearable?: boolean | undefined;
}>();
const emit = defineEmits<{ dismiss: [id: string]; dismissAll: []; clear: [] }>();

type Filter = "all" | "error" | "warning" | "info";

const text = computed<ActivityLogLabels>(() => ({ ...DEFAULT_ACTIVITY_LABELS, ...props.labels }));
const filter = ref<Filter>("all");
const groupName = `ui-activity-filter-${useId()}`;

const LEVEL_ICON: Record<ActivityLevel, string> = { info: ICON_INFO, success: ICON_CHECK, warning: ICON_WARNING, error: ICON_ERROR };
const levelWord = (level: ActivityLevel): string =>
  ({ info: text.value.levelInfo, success: text.value.levelSuccess, warning: text.value.levelWarning, error: text.value.levelError })[level];

const filterOf = (level: ActivityLevel): Filter => (level === "success" ? "info" : level);
const isOpen = (entry: ActivityEntry): boolean => entry.level === "error" && entry.dismissed !== true;

/** Oldest first by time; entries with the same time keep the order they came in. */
const chronological = computed(() =>
  props.entries
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => a.entry.time - b.entry.time || a.index - b.index)
    .map(({ entry }) => entry),
);
const shown = computed(() => chronological.value.filter((entry) => filter.value === "all" || filterOf(entry.level) === filter.value));
const newestFirst = computed(() => [...shown.value].reverse());
const anyOpen = computed(() => props.entries.some(isOpen));

const filters = computed(() => {
  const count = (want: Filter): number => props.entries.filter((entry) => filterOf(entry.level) === want).length;
  return [
    { value: "all" as const, label: fmt(text.value.filterAll, { n: props.entries.length }) },
    { value: "error" as const, label: fmt(text.value.filterErrors, { n: count("error") }) },
    { value: "warning" as const, label: fmt(text.value.filterWarnings, { n: count("warning") }) },
    { value: "info" as const, label: fmt(text.value.filterInfo, { n: count("info") }) },
  ];
});

const clock = computed(
  () => new Intl.DateTimeFormat(props.locale, { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }),
);
const iso = (time: number): string => new Date(time).toISOString();

const copyState = ref<"idle" | "copied" | "failed">("idle");
let copyTimer: ReturnType<typeof setTimeout> | undefined;
const copyStatus = computed(() => ({ idle: "", copied: text.value.copied, failed: text.value.copyFailed })[copyState.value]);

async function copyLog(): Promise<void> {
  const ok = await copyText(activityText(shown.value, props.locale === undefined ? {} : { locale: props.locale }));
  copyState.value = ok ? "copied" : "failed";
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => void (copyState.value = "idle"), 2000);
}
if (getCurrentScope() !== undefined) onScopeDispose(() => clearTimeout(copyTimer));
// A dismissed entry's button and "Dismiss all" go away.
const box = useTemplateRef<HTMLElement>("box");
useFocusWhenRemoved(() => props.entries.map(isOpen), () => box.value);
</script>

<template>
  <section ref="box" class="ui-activity" :aria-label="text.region">
    <div class="ui-activity__toolbar">
      <fieldset class="ui-activity__filter">
        <legend class="ui-activity__legend">{{ text.filterLegend }}</legend>
        <label v-for="option in filters" :key="option.value" class="ui-activity__option">
          <input v-model="filter" type="radio" class="ui-activity__radio" :name="groupName" :value="option.value" />
          <span>{{ option.label }}</span>
        </label>
      </fieldset>
      <div class="ui-activity__actions">
        <button type="button" class="ui-activity__button" v-bind="held(shown.length === 0)" @click="copyLog">{{ text.copy }}</button>
        <button v-if="anyOpen" type="button" class="ui-activity__button" @click="emit('dismissAll')">{{ text.dismissAll }}</button>
        <button v-if="clearable" type="button" class="ui-activity__button" v-bind="held(entries.length === 0)" @click="emit('clear')">
          {{ text.clear }}
        </button>
        <span class="ui-activity__sr" role="status">{{ copyStatus }}</span>
      </div>
    </div>

    <p v-if="entries.length === 0" class="ui-activity__empty">{{ text.empty }}</p>
    <p v-else-if="shown.length === 0" class="ui-activity__empty">{{ text.noMatch }}</p>
    <ol v-else class="ui-activity__list">
      <li
        v-for="entry in newestFirst"
        :key="entry.id"
        class="ui-activity__item"
        :class="[`ui-activity__item--${entry.level}`, { 'ui-activity__item--open': isOpen(entry) }]"
        :data-level="entry.level"
      >
        <div class="ui-activity__head">
          <span class="ui-activity__level">
            <svg class="ui-activity__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="LEVEL_ICON[entry.level]" /></svg>
            {{ levelWord(entry.level) }}
          </span>
          <time class="ui-activity__time" :datetime="iso(entry.time)">{{ clock.format(entry.time) }}</time>
          <span v-if="entry.source" class="ui-activity__source">{{ entry.source }}</span>
          <span class="ui-activity__message">{{ entry.message }}</span>
          <button
            v-if="isOpen(entry)"
            type="button"
            class="ui-activity__dismiss"
            :aria-label="fmt(text.dismiss, { n: entry.message })"
            :title="fmt(text.dismiss, { n: entry.message })"
            @click="emit('dismiss', entry.id)"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="ICON_ERROR" /></svg>
          </button>
        </div>
        <details v-if="entry.detail" class="ui-activity__details">
          <summary class="ui-activity__summary">{{ text.details }}</summary>
          <pre class="ui-activity__detail">{{ entry.detail }}</pre>
        </details>
      </li>
    </ol>
  </section>
</template>
