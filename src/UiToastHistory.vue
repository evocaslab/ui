<script setup lang="ts">
import { held } from "./shell/keepFocus";
import { ref, useId } from "vue";

import "./shell/shell.css";
import UiRelativeTime from "./UiRelativeTime.vue";
import { fmt } from "./lists/listText";
import { useShellText } from "./shell/shellText";
import { useToasts } from "./shell/toasts";
import type { ToastKind, Toasts } from "./shell/toasts";

/**
 * A "Notifications" button that opens a popover with the last toasts (`history` of `useToasts()`, or a private
 * `createToasts()` passed as `toasts`), newest first, so a user who missed one can read it again. Each line names its
 * kind in words, shows the message, how long ago it was shown and how often it repeated; a Clear button empties the
 * history. Escape closes the popover and returns focus to the button. Place it in a toolbar or the app bar, next to the
 * `UiToastHost` that shows the live toasts. With `icon` the button is a bell without text (its name stays for screen
 * readers and as the tooltip), for a narrow app bar. Below 600 px the popover spans the screen.
 */
const props = defineProps<{ toasts?: Toasts | undefined; icon?: boolean | undefined }>();
const queue = props.toasts ?? useToasts();
const text = useShellText();
const open = ref(false);
const button = ref<HTMLButtonElement | null>(null);
const panelId = useId();

const KIND_TEXT: Record<ToastKind, () => string> = {
  info: () => text.toastInfo,
  success: () => text.toastSuccess,
  warning: () => text.toastWarning,
  error: () => text.toastError,
};

/** Escape closes an open popover only (a closed one never takes the key from a parent dialog). */
function onKeydown(event: KeyboardEvent): void {
  if (event.key !== "Escape" || !open.value) return;
  event.stopPropagation();
  open.value = false;
  button.value?.focus();
}
</script>

<template>
  <div class="ui-toast-history" @keydown="onKeydown">
    <button
      ref="button"
      type="button"
      :class="['ui-toast-history__button', { 'ui-toast-history__button--icon': props.icon }]"
      :aria-label="props.icon ? text.toastRegion : undefined"
      :title="props.icon ? text.toastRegion : undefined"
      :aria-expanded="open"
      :aria-controls="panelId"
      @click="open = !open"
    >
      <svg v-if="props.icon" class="ui-toast-history__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M3 18l2-2v-5a7 7 0 0 1 14 0v5l2 2zm7 2h4l-2 2z" />
      </svg>
      <template v-else>{{ text.toastRegion }}</template>
    </button>
    <div v-if="open" :id="panelId" class="ui-toast-history__panel" role="group" :aria-label="text.toastRegion">
      <p v-if="queue.history.length === 0" class="ui-toast-history__empty">{{ text.toastHistoryEmpty }}</p>
      <ul v-else class="ui-toast-history__list">
        <li v-for="record in [...queue.history].reverse()" :key="`${record.at}-${record.kind}-${record.message}`" class="ui-toast-history__item">
          <span class="ui-toast__kind">{{ KIND_TEXT[record.kind]() }}:</span>{{ record.message }}
          <span v-if="record.count > 1"> ({{ fmt(text.toastRepeated, { n: record.count }) }})</span>
          <UiRelativeTime class="ui-toast-history__time" :value="record.at" />
        </li>
      </ul>
      <button type="button" class="ui-btn ui-toast-history__clear" v-bind="held(queue.history.length === 0)" @click="queue.clearHistory()">
        {{ text.toastHistoryClear }}
      </button>
    </div>
  </div>
</template>
