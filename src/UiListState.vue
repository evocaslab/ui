<script setup lang="ts">
import "./lists/lists.css";
import { computed, onMounted, onScopeDispose, ref, useTemplateRef, watch } from "vue";

import type { ActiveFilter } from "./lists/listQuery";
import { fmt, useListText } from "./lists/listText";
import type { ViewMode } from "./lists/listPrefs";
import { logTechnical, userCause } from "./lists/userError";
import type { ListStatus } from "./lists/listSource";
import { spokenText, useAnnouncer } from "./shell/announce";
import { useFocusAfterSwap } from "./shell/keepFocus";
import UiBusyOverlay from "./UiBusyOverlay.vue";
import UiListSkeleton from "./UiListSkeleton.vue";

/**
 * What a list shows instead of rows, each naming the cause and offering the next action: loading (a skeleton of the
 * `view` with `columns` columns), empty (`emptyText` says it in the app's own words; with `addLabel`, a button that emits `add`), no results (names the active
 * filters and offers to clear them) and error (offers a retry). The error state names a cause only when the app chose
 * one for the user: a string, or an error with a `userMessage` (`UserFacingError`); any other error shows the generic
 * text and goes to `console.error`, so a raw "Failed to fetch" never reaches the screen. Replace any of them with the
 * slots of the same name. The default slot is the content of a `ready` list; `reloading` covers it (inert, with the
 * "Refreshing" text) while the app fetches it again. A button of a state goes away with it: the focus moves to what
 * takes its place (the skeleton, then the rows), so a keyboard user stays in the list. A screen reader hears the text of
 * each state (your slot's too) from one live region that is in the page before it; an error is a `role="alert"`.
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
const box = useTemplateRef<HTMLElement>("box");
useFocusAfterSwap(
  () => props.status,
  () => box.value,
);
// The boxes below come with their text, which many readers skip: they are not live, the shared region says it.
const announce = useAnnouncer(() => box.value);
const say = (): void => {
  announce(() => (props.status === "error" ? "" : spokenText(box.value)));
};
onMounted(say);
watch([() => props.status, named], say);
watch(
  () => (props.status === "error" ? props.error : null),
  (error) => logTechnical(error, "list could not be loaded"),
  { immediate: true },
);
const RELOAD_DELAY_MS = 300;
const showReloading = ref(false);
let reloadTimer: ReturnType<typeof setTimeout> | undefined;
const clearReloadTimer = (): void => {
  if (reloadTimer !== undefined) {
    clearTimeout(reloadTimer);
    reloadTimer = undefined;
  }
};
watch(
  () => props.reloading === true,
  (reloading) => {
    clearReloadTimer();
    if (!reloading) {
      showReloading.value = false;
      return;
    }
    reloadTimer = setTimeout(() => {
      reloadTimer = undefined;
      showReloading.value = true;
    }, RELOAD_DELAY_MS);
  },
  { immediate: true },
);
onScopeDispose(clearReloadTimer);
</script>

<template>
  <div v-if="status === 'loading'" ref="box" class="ui-list__state" role="status" aria-live="off" aria-busy="true">
    <slot name="loading">
      <span class="ui-list__sr">{{ text.loading }}</span>
      <UiListSkeleton :view="view ?? 'table'" :columns="Math.max(1, columns ?? 3)" />
    </slot>
  </div>
  <div v-else-if="status === 'error'" ref="box" class="ui-list__state" role="alert">
    <slot name="error">
      <p>{{ cause === "" ? text.error : fmt(text.errorCause, { error: cause }) }}</p>
      <button type="button" class="ui-list__btn" @click="emit('retry')">{{ text.retry }}</button>
    </slot>
  </div>
  <div v-else-if="status === 'no-results'" ref="box" class="ui-list__state" role="status" aria-live="off">
    <slot name="no-results">
      <p>{{ fmt(text.noResultsFor, { filters: named }) }}</p>
      <button type="button" class="ui-list__btn" @click="emit('clear')">{{ text.clearAll }}</button>
    </slot>
  </div>
  <div v-else-if="status === 'empty'" ref="box" class="ui-list__state" role="status" aria-live="off">
    <slot name="empty">
      <p>{{ emptyText ?? text.empty }}</p>
      <button v-if="addLabel" type="button" class="ui-list__btn" data-list-add @click="emit('add')">{{ addLabel }}</button>
    </slot>
  </div>
  <UiBusyOverlay v-else-if="$slots.default" :busy="showReloading" :label="text.refreshing">
    <slot />
  </UiBusyOverlay>
</template>
