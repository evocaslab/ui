<script setup lang="ts">
import "./shell/shell.css";
import { computed, onMounted, ref, useTemplateRef } from "vue";

import { useUiIcons } from "./icons";
import { readJson, writeJson } from "./lists/storage";
import type { KeyValueStorage } from "./lists/storage";
import { spokenText, useAnnouncer } from "./shell/announce";
import { keepFocusAfterRemoval } from "./shell/focusAfterRemove";
import { useShellText } from "./shell/shellText";

/**
 * A notice with a tone (info, success, warning, error), the icon of that tone, an optional title, text in the default
 * slot and an action in the `action` slot. `icon` swaps the icon (a meaning or an SVG path), `icon="none"` drops it, the `icon` slot
 * draws your own.
 * `retry` adds a "Try again" button that emits `retry`; the banner stays. With `dismissible` it shows a Dismiss button; with `persistKey` the dismissal is remembered in localStorage
 * (`ui.banner.v1.<persistKey>`, never throws), so it stays gone on the next visit; change the key to show it again.
 * `expires` (an ISO date) hides it from that moment on. Info and success are `role="status"`, warning and error are
 * `role="alert"`. The button texts come from `uiShellConfigKey`. The live region stays in the page while the banner is hidden, so a
 * banner that appears later is announced (some screen readers skip a region inserted with its text). An info or success
 * banner that is added to the page with its text (`v-if`) is said through the library's shared live region.
 */
defineOptions({ inheritAttrs: false });
const props = withDefaults(
  defineProps<{
    tone?: "info" | "success" | "warning" | "error";
    icon?: string | undefined;
    retry?: boolean;
    title?: string | undefined;
    dismissible?: boolean;
    persistKey?: string | undefined;
    expires?: string | undefined;
    storage?: KeyValueStorage | undefined;
    now?: Date | undefined;
  }>(),
  { tone: "info", icon: undefined, retry: false, title: undefined, dismissible: false, persistKey: undefined, expires: undefined, storage: undefined, now: undefined },
);
const emit = defineEmits<{ dismiss: []; retry: [] }>();
const text = useShellText();
const resolve = useUiIcons();
const path = computed(() => (props.icon === "none" ? "" : resolve(props.icon ?? props.tone)));
const polite = computed(() => props.tone === "info" || props.tone === "success");

const storageKey = computed(() => (props.persistKey === undefined ? undefined : `ui.banner.v1.${props.persistKey}`));
const dismissed = ref(storageKey.value !== undefined && readJson(storageKey.value, props.storage) === true);
const expired = computed(() => {
  if (props.expires === undefined) return false;
  const end = Date.parse(props.expires);
  return !Number.isNaN(end) && (props.now ?? new Date()).getTime() >= end;
});

const region = useTemplateRef<HTMLElement>("region");
const announce = useAnnouncer(() => region.value);
/** Until the shared region has said the first text, the banner's own region is not live: heard once, not twice. */
const arrived = ref(!dismissed.value && !expired.value && polite.value);
onMounted(() => {
  if (!arrived.value) return;
  announce(() => {
    arrived.value = false;
    return polite.value ? spokenText(region.value) : "";
  });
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
  <div ref="region" class="ui-banner-region" :role="polite ? 'status' : 'alert'" :aria-live="polite && arrived ? 'off' : undefined">
    <div v-if="!dismissed && !expired" v-bind="$attrs" :class="['ui-banner', `ui-banner--${tone}`]">
      <span v-if="path !== ''" class="ui-banner__icon" aria-hidden="true">
        <slot name="icon">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="path" /></svg>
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
