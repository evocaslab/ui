<script setup lang="ts">
import { useFocusWhenRemoved } from "./shell/keepFocus";
import "./shell/shell.css";
import { ref, watch, useTemplateRef } from "vue";

import { keepFocusAfterRemoval } from "./shell/focusAfterRemove";
import { useShellText } from "./shell/shellText";

/**
 * Tells the user that this tab shows data older than the server's, with a Refresh button. It never fetches: the app
 * decides `stale` (a version header, a push message) and reloads on `refresh`. A polite `role="status"` region stays in
 * the page while the notice is hidden, so it is announced when it appears. Dismiss hides it for the current stale
 * cycle; it returns when `stale` goes false and true again. `:refreshable="false"` drops the Refresh button, for a page a
 * reload cannot bring up to date (a static report). `message`, `refreshLabel` and `dismissLabel` replace the
 * texts, which come from `uiShellConfigKey` (`staleTabMessage`, `refresh`, `bannerDismiss`). It animates nothing and paints no tint, so reduced motion and forced colours need no extra rule.
 */
defineOptions({ inheritAttrs: false });
const props = withDefaults(
  defineProps<{
    stale: boolean;
    message?: string | undefined;
    refreshLabel?: string | undefined;
    dismissLabel?: string | undefined;
    refreshable?: boolean;
  }>(),
  { message: undefined, refreshLabel: undefined, dismissLabel: undefined, refreshable: true },
);
const text = useShellText();
const emit = defineEmits<{ refresh: []; dismiss: [] }>();

const dismissed = ref(false);
watch(
  () => props.stale,
  (stale) => {
    if (!stale) dismissed.value = false;
  },
);

// The app answers `refresh` by taking the notice away, its button with it.
const notice = useTemplateRef<HTMLElement>("notice");
useFocusWhenRemoved(() => props.stale, () => notice.value);

function dismiss(event: Event): void {
  keepFocusAfterRemoval(event.currentTarget instanceof Element ? event.currentTarget.closest(".ui-stale-tab") : null);
  dismissed.value = true;
  emit("dismiss");
}
</script>

<template>
  <div class="ui-banner-region" role="status">
    <div v-if="stale && !dismissed" ref="notice" v-bind="$attrs" class="ui-banner ui-banner--warning ui-stale-tab">
      <div class="ui-banner__body">
        <span class="ui-banner__text">{{ message ?? text.staleTabMessage }}</span>
      </div>
      <div class="ui-banner__actions">
        <button v-if="refreshable" type="button" class="ui-btn" @click="emit('refresh')">{{ refreshLabel ?? text.refresh }}</button>
        <button type="button" class="ui-btn" @click="dismiss">{{ dismissLabel ?? text.bannerDismiss }}</button>
      </div>
    </div>
  </div>
</template>
