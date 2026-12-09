<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, provide, useAttrs, watch } from "vue";

import "./dialog.css";
import { useDialogConfig } from "./dialogs/dialogText";
import { useModalStack } from "./dialogs/modalStack";
import { dialogFrameKey, useDialogFrame } from "./dialogs/movableDialog";

/**
 * `v-dialog` that its `DialogTitle` can drag and expand to full screen (`dialogs/movableDialog.ts`). Every other
 * attribute (`max-width`, `persistent`, ...) goes to `v-dialog`; `fullscreen` is set here. The dialog is `scrollable`
 * (header and actions stay in view, only the body scrolls) and its content gets the `ui-dialog` class.
 * `name` keys the remembered full-screen choice, so it is unique per dialog; `expandable` off leaves out full screen.
 * Focus returns to the element that had it when the dialog opened (`v-dialog` only does that for its own activator), so
 * a dialog opened over another gives focus back down the stack. Open dialogs form one page-wide stack
 * (`useModalStack`): Esc closes only the top one, and a `persistent` dialog (which `v-dialog` leaves open on Esc) emits
 * `update:modelValue(false)` so its owner (an unsaved-changes guard) can ask.
 */
defineOptions({ inheritAttrs: false });
const props = withDefaults(defineProps<{ name: string; expandable?: boolean }>(), { expandable: true });
const open = defineModel<boolean>({ required: true });
const attrs = useAttrs();
const { isTop } = useModalStack(open);

// Capture phase: runs before `v-dialog`'s own handler, and only for the top dialog, so a stack closes one by one.
// The dialog that acts marks the Esc handled: the browser runs microtasks between listeners, so a dialog this Esc
// just opened (the discard question) is already on top when its own listener sees the same event.
function onEscape(event: KeyboardEvent): void {
  if (event.key !== "Escape" || event.defaultPrevented) return;
  const persistent = attrs["persistent"] !== undefined && attrs["persistent"] !== false;
  if (open.value && isTop.value && persistent) {
    event.preventDefault();
    open.value = false;
  }
}
onMounted(() => {
  document.addEventListener("keydown", onEscape, true);
});
onBeforeUnmount(() => {
  document.removeEventListener("keydown", onEscape, true);
});

const frame = useDialogFrame(props.name, open, {
  expandable: () => props.expandable,
  prefix: useDialogConfig().storagePrefix,
});
provide(dialogFrameKey, frame);

let opener: HTMLElement | null = null;
watch(
  open,
  async (isOpen) => {
    if (isOpen) {
      const active = document.activeElement;
      opener = active instanceof HTMLElement && active !== document.body ? active : null;
      return;
    }
    await nextTick();
    const active = document.activeElement;
    const lost = active === null || active === document.body || active.closest(".v-overlay__content") !== null;
    if (opener?.isConnected && lost) opener.focus({ preventScroll: true });
    opener = null;
  },
  { immediate: true, flush: "pre" },
);
</script>

<template>
  <v-dialog
    v-bind="$attrs"
    v-model="open"
    scrollable
    :fullscreen="frame.fullscreen.value"
    :content-props="frame.contentProps.value"
    :aria-labelledby="frame.titleId"
    :data-dialog="name"
  >
    <slot />
  </v-dialog>
</template>
