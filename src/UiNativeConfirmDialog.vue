<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, useId, useTemplateRef, watch } from "vue";

import { isSubmitShortcut } from "./dialogs/formKeys";
import { useNativeDialog } from "./dialogs/nativeDialog";
import "./nativeConfirm.css";
import { held, useFocusAfterBusy } from "./shell/keepFocus";
import { useShellText } from "./shell/shellText";

/**
 * A confirmation on a native `<dialog>`, for an app without Vuetify (a browser extension, a desktop shell): a `title`, a
 * `message`, the `target` it acts on (own line, and part of the confirm button's accessible name: "Delete Report 12"),
 * `confirmLabel`/`cancelLabel`. `v-model` is open. The focus and Esc rules are those of `UiConfirmDialog`: Enter in a
 * field and Ctrl/Cmd+Enter confirm, Esc and a click outside cancel; a `destructive` or `warning` question focuses
 * Cancel, otherwise the confirm button is focused; a field in the default slot with `autofocus` (or `data-autofocus`)
 * goes first. Emits `confirm` or `cancel` and closes through `v-model`.
 *
 * `busy` disables the buttons, shows a spinner on the confirm button and blocks every way to close; when it ends with
 * the dialog still open (an error), the confirm button has the focus again. `error` shows a message (role=alert); `closeOnConfirm` false keeps the dialog open after `confirm` so the app closes it. Slots: the default
 * one holds more text or fields, `alt` extra actions before Cancel (give them `type="button"` and the class `ui-btn`),
 * and `icon`, `cancel-icon` and `confirm-icon` an inline SVG for the title and the two buttons. Colours come from
 * `--ui-surface`, `--ui-on-surface`, `--ui-confirm-primary-bg`, `--ui-confirm-primary-fg`, `--ui-danger`,
 * `--ui-control-radius` and `--ui-scrim`.
 *
 * Use instead of: `UiConfirmDialog` in an app that does not use Vuetify.
 * Use instead of: `window.confirm` or a hand-built `<dialog>` for a question before an action.
 * Never combine with: `UiConfirmDialog` for the same question (two dialogs would open).
 */
const props = withDefaults(
  defineProps<{
    title?: string | undefined;
    message?: string | undefined;
    target?: string | undefined;
    confirmLabel?: string | undefined;
    cancelLabel?: string | undefined;
    destructive?: boolean;
    warning?: boolean;
    busy?: boolean;
    error?: string | undefined;
    closeOnConfirm?: boolean;
  }>(),
  {
    title: undefined,
    message: undefined,
    target: undefined,
    confirmLabel: undefined,
    cancelLabel: undefined,
    destructive: false,
    warning: false,
    busy: false,
    error: undefined,
    closeOnConfirm: true,
  },
);
const open = defineModel<boolean>({ required: true });
const emit = defineEmits<{ confirm: []; cancel: [] }>();
const shell = useShellText();
const id = useId();
const cautious = computed(() => props.destructive || props.warning);

const element = useTemplateRef<HTMLDialogElement>("confirm-element");
const cancelButton = useTemplateRef<HTMLButtonElement>("cancel-element");
const confirmButton = useTemplateRef<HTMLButtonElement>("ok-element");
useNativeDialog(element, open, { persistent: () => props.busy });
useFocusAfterBusy(
  () => confirmButton.value,
  () => props.busy,
);

// showModal (in useNativeDialog, registered first) moves the focus in; put it on the safe or the primary answer after it.
watch(
  [open, element],
  ([isOpen, dialog]) => {
    if (!isOpen || !dialog) return;
    void nextTick(() => {
      const field = dialog.querySelector<HTMLElement>(".ui-nconfirm__body :is([autofocus], [data-autofocus])");
      (field ?? (cautious.value ? cancelButton.value : confirmButton.value))?.focus();
    });
  },
  { immediate: true, flush: "post" },
);

// Removed while open (a `v-if` in the app): close first, so the browser gives the focus back to the opener.
let leaving = false;
onBeforeUnmount(() => {
  leaving = true;
  if (element.value?.open === true) element.value.close();
});

function answer(value: boolean): void {
  if (props.busy) return;
  if (value) {
    if (props.closeOnConfirm) open.value = false;
    emit("confirm");
  } else {
    open.value = false;
    emit("cancel");
  }
}

/** The browser may close the dialog by itself (a second Esc without other input): that answers no too. */
function onClose(): void {
  if (!leaving && open.value) emit("cancel");
}

// A click outside: pressed and released on the backdrop, so a text selection that ends there does not cancel.
let pressedOutside = false;
function onPointerdown(event: PointerEvent): void {
  pressedOutside = event.target === element.value;
}
function onClick(event: MouseEvent): void {
  if (pressedOutside && event.target === element.value) answer(false);
  pressedOutside = false;
}

function onKeydown(event: KeyboardEvent): void {
  if (!isSubmitShortcut(event)) return;
  event.preventDefault();
  answer(true);
}
</script>

<template>
  <!-- eslint-disable-next-line vuejs-accessibility/click-events-have-key-events, vuejs-accessibility/no-static-element-interactions -- the click is the backdrop's; Escape is its keyboard way -->
  <dialog
    ref="confirm-element"
    class="ui-nconfirm"
    :aria-labelledby="`${id}-title`"
    :aria-describedby="`${id}-body`"
    @cancel.prevent="answer(false)"
    @close="onClose"
    @pointerdown="onPointerdown"
    @click="onClick"
  >
    <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -- the form only reads Ctrl+Enter from its fields -->
    <form class="ui-nconfirm__form" :aria-busy="busy" @submit.prevent="answer(true)" @keydown="onKeydown">
      <h2 :id="`${id}-title`" class="ui-nconfirm__title">
        <slot name="icon" />
        <span>{{ title ?? shell.confirmTitle }}</span>
      </h2>
      <div :id="`${id}-body`" class="ui-nconfirm__body">
        <p v-if="message !== undefined">{{ message }}</p>
        <p v-if="target !== undefined" class="ui-nconfirm__target">
          <strong>{{ target }}</strong>
        </p>
        <slot />
      </div>
      <p v-if="error" class="ui-nconfirm__error" role="alert">{{ error }}</p>
      <div class="ui-nconfirm__actions" :class="{ 'ui-nconfirm__actions--cautious': cautious }">
        <slot name="alt" />
        <button ref="cancel-element" type="button" class="ui-btn ui-nconfirm__cancel" v-bind="held(busy)" @click="answer(false)">
          <slot name="cancel-icon" />
          <span>{{ cancelLabel ?? shell.cancel }}</span>
        </button>
        <button
          ref="ok-element"
          type="submit"
          class="ui-btn ui-nconfirm__confirm"
          :class="{ 'ui-nconfirm__confirm--danger': destructive, 'ui-nconfirm__confirm--warning': warning && !destructive }"
          v-bind="held(busy)"
          :aria-busy="busy || undefined"
          :aria-label="target === undefined ? undefined : `${confirmLabel ?? shell.confirm} ${target}`"
        >
          <slot name="confirm-icon" />
          <span>{{ confirmLabel ?? shell.confirm }}</span>
        </button>
      </div>
    </form>
  </dialog>
</template>
