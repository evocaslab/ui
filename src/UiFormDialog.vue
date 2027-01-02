<script setup lang="ts">
import { held } from "./shell/keepFocus";
import { ref, watch } from "vue";

import "./dialogActions.css";
import { useDialogConfig } from "./dialogs/dialogText";
import DialogTitle from "./DialogTitle.vue";
import DiscardDialog from "./DiscardDialog.vue";
import MovableDialog from "./MovableDialog.vue";
import { type ValidatingForm, focusFirstError, focusFirstField, isSubmitShortcut } from "./dialogs/formKeys";
import type { UnsavedGuard } from "./forms/useUnsavedGuard";
import { useUiIcons, vuetifyIcon } from "./icons";
import { fmt } from "./lists/listText";
import { useShellText } from "./shell/shellText";

/**
 * A dialog around a few fields (the default slot) with Cancel and one primary action. Enter in a single-line field and
 * Ctrl/Cmd+Enter anywhere submit; Esc and Cancel close (not while `busy`); the first field has the focus when it
 * opens. A submit is dropped while `busy` or `valid` is false, and fields with `rules` show their messages first; a submit with errors focuses the first field in error.
 * With a `guard` (`useUnsavedGuard`) Esc, a click outside, the title and Cancel ask before dropping edits and the
 * title shows the "Unsaved changes" badge. `error` is shown in an alert under the fields; a new or changed one is
 * scrolled into view. `name` keys the remembered
 * full-screen choice, so it is unique per dialog. The action row wraps; under 480 px it stays one compact row (without the keyboard hint) while the labels fit; the `alt` slot holds
 * extra alternative actions before Cancel (the primary action stays last).
 */
const props = withDefaults(
  defineProps<{
    name: string;
    title: string;
    subtitle?: string | undefined;
    intro?: string | undefined;
    submitLabel: string;
    busy?: boolean;
    valid?: boolean;
    error?: string | undefined;
    guard?: UnsavedGuard | undefined;
    icon?: string | undefined;
    submitIcon?: string | undefined;
  }>(),
  { busy: false, valid: true, subtitle: undefined, intro: undefined, error: undefined, guard: undefined, icon: undefined, submitIcon: undefined },
);
const open = defineModel<boolean>({ required: true });
const emit = defineEmits<{ submit: [] }>();
const text = useShellText();
const { icons } = useDialogConfig();
const resolve = useUiIcons();
const draw = (icon: string) => vuetifyIcon(resolve(icon));
const formEl = ref<(ValidatingForm & { $el: HTMLElement }) | null>(null);

// The fields scroll: an error under a long form would be missed.
watch(
  () => props.error,
  (error) => {
    if (error === undefined || error === "") return;
    const alert = formEl.value?.$el.querySelector<HTMLElement>("[data-testid=form-error]");
    if (alert && typeof alert.scrollIntoView === "function") alert.scrollIntoView({ block: "nearest" });
  },
  { flush: "post" },
);

function close(): void {
  if (props.guard === undefined) open.value = false;
  else props.guard.requestClose();
}
function onUpdate(value: boolean): void {
  if (props.guard === undefined) open.value = value;
  else props.guard.update(value);
}
async function submit(): Promise<void> {
  if (props.busy || !props.valid) return;
  if (await focusFirstError(formEl.value)) emit("submit");
}
function onKeydown(event: KeyboardEvent): void {
  if (!isSubmitShortcut(event)) return;
  event.preventDefault();
  void submit();
}
</script>

<template>
  <MovableDialog :model-value="open" :name="name" max-width="560" :persistent="busy || guard !== undefined" @update:model-value="onUpdate" @after-enter="focusFirstField(formEl?.$el)">
    <v-form ref="formEl" class="h-100" @submit.prevent="submit" @keydown="onKeydown">
      <v-card class="h-100" data-testid="form-dialog">
        <DialogTitle :unsaved="guard?.dirty.value ?? false" :subtitle="subtitle" :icon="icon ?? icons.edit">{{ title }}</DialogTitle>
        <v-card-text>
          <p v-if="intro" class="mb-3">{{ intro }}</p>
          <slot />
          <v-alert v-if="error" type="error" :icon="draw('error')" variant="tonal" density="compact" class="mt-4" role="alert" data-testid="form-error">{{ error }}</v-alert>
        </v-card-text>
        <v-card-actions class="ui-dialog-actions ui-dialog-actions--compact">
          <span class="ui-dialog-actions__hint text-medium-emphasis ms-2">{{ fmt(text.submitHint, { n: submitLabel.toLowerCase() }) }}</span>
          <v-spacer />
          <slot name="alt" />
          <v-btn v-bind="held(busy)" data-testid="form-cancel" @click="close()">{{ text.cancel }}</v-btn>
          <v-btn type="submit" color="primary" variant="flat" :prepend-icon="draw(submitIcon ?? icons.confirm)" :disabled="!valid" :loading="busy" data-testid="form-submit">{{ submitLabel }}</v-btn>
        </v-card-actions>
        <DiscardDialog v-if="guard !== undefined" :guard="guard" />
      </v-card>
    </v-form>
  </MovableDialog>
</template>
