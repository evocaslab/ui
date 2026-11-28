<script setup lang="ts">
import { computed, ref } from "vue";

import { decodeStartPage, encodeStartPage } from "./shell/startPage";

/**
 * "Make this my start page", for the header or overflow area of any page. `page` is the choice id of this page (the
 * same ids as `UiStartPageSetting`), `query` the page's current query and `queryKeys` the keys that count as part of
 * the page (its filters): only those are stored, as one string `page?key=value` (see `encodeStartPage`), never a URL,
 * so nothing can redirect off-site. `saved` is the stored value (the same one the settings card edits). When it is
 * this page with the same filters the button reads `activeLabel` and is pressed (`aria-pressed`), and the action
 * becomes an undo: `save(null)` clears it. `save(value)` stores per user on the server; while it runs the button is
 * busy, when it throws `errorText` shows as an alert and `error` is emitted, after a save `saved` is emitted and
 * `savedText` / `clearedText` is announced in a polite live region. Texts come from the app's own i18n.
 */
const props = withDefaults(
  defineProps<{
    page: string;
    saved: string | null | undefined;
    label: string;
    activeLabel: string;
    query?: Record<string, unknown> | undefined;
    queryKeys?: readonly string[];
    save: (value: string | null) => void | Promise<void>;
    savedText?: string;
    clearedText?: string;
    errorText?: string;
  }>(),
  { query: undefined, queryKeys: () => [], savedText: "Saved as your start page.", clearedText: "Start page cleared.", errorText: "Could not save the start page." },
);
const emit = defineEmits<{ saved: [value: string | null]; error: [error: unknown] }>();

const mine = computed(() => encodeStartPage(props.page, props.query, props.queryKeys));
/** This page, with these filters, is the stored start page. */
const active = computed(() => {
  const stored = decodeStartPage(props.saved, props.queryKeys);
  return stored !== null && encodeStartPage(stored.id, stored.query, props.queryKeys) === mine.value;
});
const busy = ref(false);
const message = ref("");
const failed = ref(false);

async function toggle(): Promise<void> {
  if (busy.value) return;
  const next = active.value ? null : mine.value;
  busy.value = true;
  failed.value = false;
  message.value = "";
  try {
    await props.save(next);
    message.value = next === null ? props.clearedText : props.savedText;
    emit("saved", next);
  } catch (error) {
    failed.value = true;
    emit("error", error);
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <span class="ui-setstart">
    <button type="button" class="ui-setstart__button" :aria-pressed="active" :aria-busy="busy" :disabled="busy" data-testid="set-start-page" @click="toggle">
      {{ active ? activeLabel : label }}
    </button>
    <span class="ui-setstart__live" role="status">{{ message }}</span>
    <span v-if="failed" class="ui-setstart__error" role="alert">{{ errorText }}</span>
  </span>
</template>

<style>
.ui-setstart { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
.ui-setstart__button {
  min-height: 44px; padding: 0 0.75rem; border: 1px solid color-mix(in srgb, currentColor 40%, transparent); border-radius: 6px;
  background: none; color: inherit; font: inherit; cursor: pointer;
}
.ui-setstart__button[aria-pressed="true"] { background: color-mix(in srgb, currentColor 14%, transparent); font-weight: 600; }
/* Forced colours drop the tint: a pressed button takes the system selection colours. */
@media (forced-colors: active) {
  .ui-setstart__button[aria-pressed="true"] { forced-color-adjust: none; background: SelectedItem; color: SelectedItemText; }
}
.ui-setstart__button:focus-visible { outline: var(--focus-ring, 2px solid currentColor); outline-offset: var(--focus-offset, 2px); }
.ui-setstart__button:disabled { cursor: progress; opacity: 0.7; }
.ui-setstart__live:empty { display: none; }
.ui-setstart__error { color: var(--ui-error, #b3261e); }
</style>
