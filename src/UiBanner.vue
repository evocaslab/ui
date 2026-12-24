<script setup lang="ts">
import "./shell/shell.css";
import { computed, ref } from "vue";

import { readJson, writeJson } from "./lists/storage";
import type { KeyValueStorage } from "./lists/storage";
import { keepFocusAfterRemoval } from "./shell/focusAfterRemove";
import { useShellText } from "./shell/shellText";

const TONE_ICONS: Record<"info" | "success" | "warning" | "error", string> = {
  info: "M11,9H13V7H11M12,20C7.59,20 4,16.41 4,12C4,7.59 7.59,4 12,4C16.41,4 20,7.59 20,12C20,16.41 16.41,20 12,20M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M11,17H13V11H11V17Z",
  success: "M12,2C6.5,2 2,6.5 2,12C2,17.5 6.5,22 12,22C17.5,22 22,17.5 22,12C22,6.5 17.5,2 12,2M12,20C7.59,20 4,16.41 4,12C4,7.59 7.59,4 12,4C16.41,4 20,7.59 20,12C20,16.41 16.41,20 12,20M16.59,7.58L10,14.17L7.41,11.59L6,13L10,17L18,9L16.59,7.58Z",
  warning: "M12,2L1,21H23M12,6L19.53,19H4.47M11,10V14H13V10M11,16V18H13V16",
  error: "M11,15H13V17H11V15M11,7H13V13H11V7M12,2C6.47,2 2,6.5 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M12,20A8,8 0 0,1 4,12A8,8 0 0,1 12,4A8,8 0 0,1 20,12A8,8 0 0,1 12,20Z",
};

/**
 * A notice with a tone (`info`, `success`, `warning`, `error`), a default decorative icon per tone (replaceable with
 * the `icon` slot), an optional title, text in the default slot and an action in the `action` slot. With `retry` it
 * shows a Retry button (`retry` event). With `dismissible` it shows a Dismiss button; with `persistKey` the dismissal
 * is remembered in localStorage (`ui.banner.v1.<persistKey>`, never throws), so it stays gone on the next visit; change
 * the key to show it again. `expires` (an ISO date) hides it from that moment on. Info and success are `role="status"`,
 * warning and error are `role="alert"`. The Dismiss and Retry texts come from `uiShellConfigKey`. The live region
 * stays in the page while the banner is hidden, so a banner that appears later is announced (some screen readers skip a
 * region inserted with its text).
 */
defineOptions({ inheritAttrs: false });
const props = withDefaults(
  defineProps<{
    tone?: "info" | "success" | "warning" | "error";
    title?: string | undefined;
    dismissible?: boolean;
    retry?: boolean;
    persistKey?: string | undefined;
    expires?: string | undefined;
    storage?: KeyValueStorage | undefined;
    now?: Date | undefined;
  }>(),
  { tone: "info", title: undefined, dismissible: false, retry: false, persistKey: undefined, expires: undefined, storage: undefined, now: undefined },
);
const emit = defineEmits<{ dismiss: []; retry: [] }>();
const text = useShellText();

const storageKey = computed(() => (props.persistKey === undefined ? undefined : `ui.banner.v1.${props.persistKey}`));
const dismissed = ref(storageKey.value !== undefined && readJson(storageKey.value, props.storage) === true);
const expired = computed(() => {
  if (props.expires === undefined) return false;
  const end = Date.parse(props.expires);
  return !Number.isNaN(end) && (props.now ?? new Date()).getTime() >= end;
});
const role = computed(() => (props.tone === "warning" || props.tone === "error" ? "alert" : "status"));
const iconPath = computed(() => TONE_ICONS[props.tone]);

function dismiss(event: Event): void {
  // The focused Dismiss button goes away with the banner: hand the focus to the next control first.
  keepFocusAfterRemoval(event.currentTarget instanceof Element ? event.currentTarget.closest(".ui-banner") : null);
  dismissed.value = true;
  if (storageKey.value !== undefined) writeJson(storageKey.value, true, props.storage);
  emit("dismiss");
}
</script>

<template>
  <div class="ui-banner-region" :role="role">
    <div v-if="!dismissed && !expired" v-bind="$attrs" :class="['ui-banner', `ui-banner--${tone}`]">
      <span class="ui-banner__icon" aria-hidden="true">
        <slot name="icon">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="iconPath" /></svg>
        </slot>
      </span>
      <div class="ui-banner__body">
        <strong v-if="title !== undefined" class="ui-banner__title">{{ title }}</strong>
        <span class="ui-banner__text"><slot /></span>
      </div>
      <div class="ui-banner__actions">
        <slot name="action" />
        <button v-if="retry" type="button" class="ui-btn" data-testid="banner-retry" @click="emit('retry')">{{ text.retry }}</button>
        <button v-if="dismissible" type="button" class="ui-btn" @click="dismiss">{{ text.bannerDismiss }}</button>
      </div>
    </div>
  </div>
</template>
