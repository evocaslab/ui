<script setup lang="ts">
import "./shell/shell.css";
import { fmt } from "./lists/listText";
import { keepFocusAfterRemoval } from "./shell/focusAfterRemove";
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
// Pointer and focus both hold the clock: leaving with the pointer while focus is still on the toast (or the other
// way round) must not resume it.
function onLeave(event: MouseEvent, id: number): void {
  if (event.currentTarget instanceof Element && event.currentTarget.matches(":focus-within")) return;
  queue.resume(id);
}
function onFocusOut(event: FocusEvent, id: number): void {
  const box = event.currentTarget;
  if (!(box instanceof Element)) return;
  if (event.relatedTarget instanceof Node && box.contains(event.relatedTarget)) return;
  if (box.matches(":hover")) return;
  queue.resume(id);
}
/** A button that removes its own toast would drop the focus on the page body: hand it to the next control first. */
function leaving(event: Event): void {
  keepFocusAfterRemoval(event.currentTarget instanceof Element ? event.currentTarget.closest(".ui-toast") : null);
}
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
          @mouseleave="onLeave($event, toast.id)"
          @focusin="queue.pause(toast.id)"
          @focusout="onFocusOut($event, toast.id)"
        >
          <span class="ui-toast__body">
            <span class="ui-toast__kind">{{ KIND_TEXT[toast.kind]() }}:</span>{{ toast.message }}
            <span v-if="toast.count > 1"> ({{ fmt(text.toastRepeated, { n: toast.count }) }})</span>
          </span>
          <button v-for="action in toast.actions" :key="action.label" type="button" class="ui-toast__action" @click="leaving($event); queue.act(toast.id, action)">
            {{ action.label }}
          </button>
          <button type="button" class="ui-toast__close" :aria-label="fmt(text.toastClose, { n: toast.message })" :title="fmt(text.toastClose, { n: toast.message })" @click="leaving($event); queue.dismiss(toast.id)">
            <span aria-hidden="true">×</span>
          </button>
        </li>
        </ul>
      </div>
    </template>
  </div>
</template>
