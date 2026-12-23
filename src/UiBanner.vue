<script setup lang="ts">
import "./shell/shell.css";
import { computed, ref } from "vue";

import { readJson, writeJson } from "./lists/storage";
import type { KeyValueStorage } from "./lists/storage";
import { keepFocusAfterRemoval } from "./shell/focusAfterRemove";
import { useShellText } from "./shell/shellText";

/**
 * A notice with a tone (info, warning, error), an optional title, text in the default slot and an action in the `action`
 * slot. With `dismissible` it shows a Dismiss button; with `persistKey` the dismissal is remembered in localStorage
 * (`ui.banner.v1.<persistKey>`, never throws), so it stays gone on the next visit; change the key to show it again.
 * `expires` (an ISO date) hides it from that moment on. Info is `role="status"`, warning and error are `role="alert"`.
 * The Dismiss text comes from `uiShellConfigKey`. The live region stays in the page while the banner is hidden, so a
 * banner that appears later is announced (some screen readers skip a region inserted with its text).
 */
defineOptions({ inheritAttrs: false });
const props = withDefaults(
  defineProps<{
    tone?: "info" | "warning" | "error";
    title?: string | undefined;
    dismissible?: boolean;
    persistKey?: string | undefined;
    expires?: string | undefined;
    storage?: KeyValueStorage | undefined;
    now?: Date | undefined;
  }>(),
  { tone: "info", title: undefined, dismissible: false, persistKey: undefined, expires: undefined, storage: undefined, now: undefined },
);
const emit = defineEmits<{ dismiss: [] }>();
const text = useShellText();

const storageKey = computed(() => (props.persistKey === undefined ? undefined : `ui.banner.v1.${props.persistKey}`));
const dismissed = ref(storageKey.value !== undefined && readJson(storageKey.value, props.storage) === true);
const expired = computed(() => {
  if (props.expires === undefined) return false;
  const end = Date.parse(props.expires);
  return !Number.isNaN(end) && (props.now ?? new Date()).getTime() >= end;
});

function dismiss(event: Event): void {
  // The focused Dismiss button goes away with the banner: hand the focus to the next control first.
  keepFocusAfterRemoval(event.currentTarget instanceof Element ? event.currentTarget.closest(".ui-banner") : null);
  dismissed.value = true;
  if (storageKey.value !== undefined) writeJson(storageKey.value, true, props.storage);
  emit("dismiss");
}
</script>

<template>
  <div class="ui-banner-region" :role="tone === 'info' ? 'status' : 'alert'">
    <div v-if="!dismissed && !expired" v-bind="$attrs" :class="['ui-banner', `ui-banner--${tone}`]">
      <div class="ui-banner__body">
        <strong v-if="title !== undefined" class="ui-banner__title">{{ title }}</strong>
        <span class="ui-banner__text"><slot /></span>
      </div>
      <div class="ui-banner__actions">
        <slot name="action" />
        <button v-if="dismissible" type="button" class="ui-btn" @click="dismiss">{{ text.bannerDismiss }}</button>
      </div>
    </div>
  </div>
</template>
