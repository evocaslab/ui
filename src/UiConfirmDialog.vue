<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from "vue";

import DialogTitle from "./DialogTitle.vue";
import MovableDialog from "./MovableDialog.vue";
import { useDialogConfig } from "./dialogs/dialogText";
import { isSubmitShortcut } from "./dialogs/formKeys";
import { useUiIcons, vuetifyIcon } from "./icons";
import "./dialogActions.css";
import "./shell/shell.css";
import { useShellText } from "./shell/shellText";

/**
 * A confirmation built on `MovableDialog`: a `title`, a `message`, the `target` it acts on (own line, and part of the
 * confirm button's accessible name: "Delete Report 12"), `confirmLabel`/`cancelLabel`. `v-model` is open. Enter confirms
 * (the confirm button submits the form), Esc and a click outside cancel. A `destructive` question focuses Cancel
 * (`data-autofocus`) and paints the confirm button as an error; a `warning` question (risky, not destructive: it changes something others rely on) also focuses Cancel, with a warning icon and a warning-coloured confirm button; otherwise the confirm button is focused. Emits
 * `confirm` or `cancel` (and closes through `v-model`). Use `useConfirm()` with `UiConfirmHost` for the promise form.
 *
 * For a confirmation that does work (a delete request, a form with a reason): `busy` disables the buttons, shows a
 * spinner on the confirm button and blocks every way to close; `error` shows a message (role=alert) under the content;
 * `closeOnConfirm` false keeps the dialog open after `confirm` so the app closes it (`v-model`) when the work succeeds;
 * the default slot holds fields (Enter in a field confirms, Ctrl/Cmd+Enter confirms from anywhere, including a
 * multi-line field). `subtitle` is a second line under the title; `icon` replaces the title icon (a destructive question
 * has a warning icon otherwise), `iconColor` tints it (a warning question's icon is warning-coloured by default) and `confirmIcon` is shown before the confirm label. `confirmValue` asks the user to
 * type that exact text (compared after trimming, case-sensitive) in a field labelled `confirmValueLabel` (default from
 * `uiDialogConfigKey` text); the confirm button stays disabled and Enter does nothing until it matches; the field is
 * cleared whenever the dialog opens. `guard` is asked before the dialog is cancelled (Cancel, Esc, a click outside):
 * when it returns (or resolves to) false the dialog stays open and `cancel` is not emitted; use it to ask about unsaved
 * changes in the slot fields. The action row wraps (labels wrap too, nothing is clipped) and stacks full width under
 * 480 px; the `alt` slot holds extra alternative actions (a passkey button) before Cancel, primary action last.
 * A field with `autofocus` (or `data-autofocus`) in the dialog body has the focus when the dialog opens, instead of an
 * answer button. `unsaved` shows the "Unsaved changes" badge on the title (the app says when its slot fields are
 * edited). A new or changed `error` is scrolled into view.
 *
 * Use instead of: `window.confirm` or a hand-built dialog for a yes/no question.
 * Use instead of: `useConfirm()` when the dialog holds fields, shows `busy` work or an `error`, or asks for a typed `confirmValue`.
 * Never combine with: `useConfirm()` for the same question (two dialogs would open); `useConfirm()` with `UiConfirmHost` is for a plain yes/no promise.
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
    subtitle?: string | undefined;
    icon?: string | undefined;
    iconColor?: string | undefined;
    confirmIcon?: string | undefined;
    closeOnConfirm?: boolean;
    confirmValue?: string | undefined;
    confirmValueLabel?: string | undefined;
    guard?: (() => boolean | Promise<boolean>) | undefined;
    unsaved?: boolean;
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
    subtitle: undefined,
    icon: undefined,
    iconColor: undefined,
    confirmIcon: undefined,
    closeOnConfirm: true,
    confirmValue: undefined,
    confirmValueLabel: undefined,
    guard: undefined,
    unsaved: false,
  },
);
const open = defineModel<boolean>({ required: true });
const emit = defineEmits<{ confirm: []; cancel: [] }>();
const shell = useShellText();
const { icons, text } = useDialogConfig();
const typed = ref("");
const messageId = useId();
const targetId = useId();
const describedBy = computed(() => {
  const ids = [props.message !== undefined ? messageId : "", props.target !== undefined ? targetId : ""].filter(Boolean);
  return ids.length > 0 ? ids.join(" ") : undefined;
});
const resolve = useUiIcons();
const draw = (icon: string) => vuetifyIcon(resolve(icon));
const cautious = computed(() => props.destructive || props.warning);
// The built-in warning icon and a warning question's own icon are tinted; `iconColor` overrides both.
const titleIconColor = computed(() => props.iconColor ?? (props.icon === undefined || props.warning ? "warning" : undefined));
const matches = computed(() => props.confirmValue === undefined || typed.value.trim() === props.confirmValue);
watch(open, (value) => {
  if (value) typed.value = "";
}, { immediate: true });
const cancelButton = ref<{ $el: HTMLElement } | null>(null);
const confirmButton = ref<{ $el: HTMLElement } | null>(null);

const body = ref<HTMLElement | null>(null);

// v-dialog focuses its own content right after `after-enter`; after it, put the focus on the field that asks for it,
// else on the safe or the primary answer.
function focusAnswer(): void {
  void nextTick(() => {
    const field = body.value?.querySelector<HTMLElement>("[autofocus], [data-autofocus]");
    if (field) field.focus();
    else (cautious.value ? cancelButton.value : confirmButton.value)?.$el.focus();
  });
}

// The body scrolls: an error that appears below the fold would be missed.
watch(
  () => props.error,
  (error) => {
    if (error === undefined || error === "") return;
    const alert = body.value?.querySelector<HTMLElement>("[data-testid=confirm-error]");
    if (alert && typeof alert.scrollIntoView === "function") alert.scrollIntoView({ block: "nearest" });
  },
  { flush: "post" },
);

function cancel(): void {
  open.value = false;
  emit("cancel");
}

// True while an async `guard` is pending: a second close attempt must not ask again.
let asking = false;

function answer(value: boolean): void {
  if (props.busy) return;
  if (value) {
    if (!matches.value) return;
    if (props.closeOnConfirm) open.value = false;
    emit("confirm");
  } else if (props.guard === undefined) {
    cancel();
  } else if (!asking) {
    asking = true;
    void Promise.resolve(props.guard())
      .then((allowed) => {
        if (allowed) cancel();
      })
      .finally(() => {
        asking = false;
      });
  }
}

function onKeydown(event: KeyboardEvent): void {
  if (!isSubmitShortcut(event)) return;
  event.preventDefault();
  answer(true);
}
</script>

<template>
  <MovableDialog
    :model-value="open"
    name="confirm"
    :expandable="false"
    max-width="440"
    :persistent="busy"
    :aria-describedby="describedBy"
    @update:model-value="(value: boolean) => value || answer(false)"
    @after-enter="focusAnswer"
  >
    <v-card data-testid="confirm-dialog">
      <DialogTitle :icon="icon ?? (cautious ? icons.discardWarning : undefined)" :icon-color="titleIconColor" :subtitle="subtitle" :unsaved="unsaved">{{ title ?? shell.confirmTitle }}</DialogTitle>
      <form :aria-busy="busy" @submit.prevent="answer(true)" @keydown="onKeydown">
        <v-card-text>
          <div ref="body">
          <p v-if="message !== undefined" :id="messageId" class="ui-confirm__message">{{ message }}</p>
          <p v-if="target !== undefined" :id="targetId" class="ui-confirm__target">
            <strong>{{ target }}</strong>
          </p>
          <v-text-field
            v-if="confirmValue !== undefined"
            v-model="typed"
            :label="confirmValueLabel ?? text.confirmValueLabel"
            :disabled="busy"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            density="comfortable"
            variant="outlined"
            hide-details
            class="mt-3"
            data-testid="confirm-value"
          />
          <slot />
          <v-alert v-if="error" type="error" :icon="draw('error')" variant="tonal" density="compact" class="mt-4" role="alert" data-testid="confirm-error">{{ error }}</v-alert>
          </div>
        </v-card-text>
        <v-card-actions class="ui-dialog-actions" :class="{ 'ui-dialog-actions--destructive': cautious }">
          <v-spacer />
          <slot name="alt" />
          <v-btn ref="cancelButton" type="button" :disabled="busy" :data-autofocus="cautious ? '' : undefined" data-testid="confirm-cancel" @click="answer(false)">{{
            cancelLabel ?? shell.cancel
          }}</v-btn>
          <v-btn
            ref="confirmButton"
            type="submit"
            variant="flat"
            :color="destructive ? 'error' : warning ? 'warning' : 'primary'"
            v-bind="confirmIcon === undefined ? {} : { prependIcon: draw(confirmIcon) }"
            :loading="busy"
            :disabled="!matches"
            :aria-label="target === undefined ? undefined : `${confirmLabel ?? shell.confirm} ${target}`"
            :data-autofocus="cautious ? undefined : ''"
            data-testid="confirm-ok"
            >{{ confirmLabel ?? shell.confirm }}</v-btn
          >
        </v-card-actions>
      </form>
    </v-card>
  </MovableDialog>
</template>
