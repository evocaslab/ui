<script setup lang="ts">
import "./shell/shell.css";
import { fmt } from "./lists/listText";
import { useShellText } from "./shell/shellText";
import { useToasts } from "./shell/toasts";
import type { Toast, ToastKind, Toasts } from "./shell/toasts";

/**
 * Shows the toast queue (`useToasts()`, or a private `createToasts()` passed as `toasts`) in the corner. Two live
 * regions that exist before any toast: a polite `role=status` for info, success and warning, and `role=alert` for
 * errors, which stay until closed. Each toast names its kind in words (not colour alone), shows a button per action
 * (`push({ message, actions: [{ label: "Undo", run }] })`; a click closes the toast and runs it), has a labelled close button,
 * and holds its auto-dismiss clock while the pointer or keyboard focus is on it. Mount once near the root of the app.
 */
const props = defineProps<{ toasts?: Toasts | undefined }>();
const queue = props.toasts ?? useToasts();
const text = useShellText();

const KIND_TEXT: Record<ToastKind, () => string> = {
  info: () => text.toastInfo,
  success: () => text.toastSuccess,
  warning: () => text.toastWarning,
  error: () => text.toastError,
};
const polite = (): Toast[] => queue.toasts.filter((toast) => toast.kind !== "error");
const alerts = (): Toast[] => queue.toasts.filter((toast) => toast.kind === "error");
</script>

<template>
  <div class="ui-toasts" role="region" :aria-label="text.toastRegion">
    <template v-for="region in [{ role: 'status', toasts: polite() }, { role: 'alert', toasts: alerts() }]" :key="region.role">
      <div :role="region.role" :data-region="region.role">
        <ul class="ui-toasts__list">
        <li
          v-for="toast in region.toasts"
          :key="toast.id"
          class="ui-toast"
          :class="`ui-toast--${toast.kind}`"
          @mouseenter="queue.pause(toast.id)"
          @mouseleave="queue.resume(toast.id)"
          @focusin="queue.pause(toast.id)"
          @focusout="queue.resume(toast.id)"
        >
          <span class="ui-toast__body">
            <span class="ui-toast__kind">{{ KIND_TEXT[toast.kind]() }}:</span>{{ toast.message }}
            <span v-if="toast.count > 1"> ({{ fmt(text.toastRepeated, { n: toast.count }) }})</span>
          </span>
          <button v-for="action in toast.actions" :key="action.label" type="button" class="ui-toast__action" @click="queue.act(toast.id, action)">
            {{ action.label }}
          </button>
          <button type="button" class="ui-toast__close" :aria-label="fmt(text.toastClose, { n: toast.message })" :title="fmt(text.toastClose, { n: toast.message })" @click="queue.dismiss(toast.id)">
            <span aria-hidden="true">×</span>
          </button>
        </li>
        </ul>
      </div>
    </template>
  </div>
</template>
