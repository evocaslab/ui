<script setup lang="ts">
import "./lists/lists.css";
import { computed, watch } from "vue";

import type { ActiveFilter } from "./lists/listQuery";
import { fmt, useListText } from "./lists/listText";
import type { ViewMode } from "./lists/listPrefs";
import { logTechnical, userCause } from "./lists/userError";
import type { ListStatus } from "./lists/useList";
import UiBusyOverlay from "./UiBusyOverlay.vue";
import UiListSkeleton from "./UiListSkeleton.vue";

/**
 * What a list shows instead of rows, each naming the cause and offering the next action: loading (a skeleton of the
 * `view` with `columns` columns), empty (`emptyText` says it in the app's own words; with `addLabel`, a button that emits `add`), no results (names the active
 * filters and offers to clear them) and error (offers a retry). The error state names a cause only when the app chose
 * one for the user: a string, or an error with a `userMessage` (`UserFacingError`); any other error shows the generic
 * text and goes to `console.error`, so a raw "Failed to fetch" never reaches the screen. Replace any of them with the
 * slots of the same name. The default slot is the content of a `ready` list; `reloading` covers it (inert, with the
 * "Refreshing" text) while the app fetches it again.
 */
const props = defineProps<{
  status: ListStatus;
  active?: readonly ActiveFilter[];
  view?: ViewMode;
  error?: unknown;
  addLabel?: string | undefined;
  emptyText?: string | undefined;
  columns?: number | undefined;
  reloading?: boolean | undefined;
}>();
const emit = defineEmits<{ clear: []; retry: []; add: [] }>();
const text = useListText();
const named = computed(() => (props.active ?? []).map((filter) => `${filter.label}: ${filter.text}`).join("; "));
const cause = computed(() => userCause(props.error));
watch(
  () => (props.status === "error" ? props.error : null),
  (error) => logTechnical(error, "list could not be loaded"),
  { immediate: true },
);
</script>

<template>
  <div v-if="status === 'loading'" class="ui-list__state" role="status" aria-busy="true">
    <slot name="loading">
      <span class="ui-list__sr">{{ text.loading }}</span>
      <UiListSkeleton :view="view ?? 'table'" :columns="Math.max(1, columns ?? 3)" />
    </slot>
  </div>
  <div v-else-if="status === 'error'" class="ui-list__state" role="alert">
    <slot name="error">
      <p>{{ cause === "" ? text.error : fmt(text.errorCause, { error: cause }) }}</p>
      <button type="button" class="ui-list__btn" @click="emit('retry')">{{ text.retry }}</button>
    </slot>
  </div>
  <div v-else-if="status === 'no-results'" class="ui-list__state" role="status">
    <slot name="no-results">
      <p>{{ fmt(text.noResultsFor, { filters: named }) }}</p>
      <button type="button" class="ui-list__btn" @click="emit('clear')">{{ text.clearAll }}</button>
    </slot>
  </div>
  <div v-else-if="status === 'empty'" class="ui-list__state" role="status">
    <slot name="empty">
      <p>{{ emptyText ?? text.empty }}</p>
      <button v-if="addLabel" type="button" class="ui-list__btn" data-list-add @click="emit('add')">{{ addLabel }}</button>
    </slot>
  </div>
  <UiBusyOverlay v-else-if="$slots.default" :busy="reloading === true" :label="text.refreshing">
    <slot />
  </UiBusyOverlay>
</template>
