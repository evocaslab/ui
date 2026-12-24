<script setup lang="ts">
import { nextTick, onMounted, ref, useId } from "vue";

import "./shell/shell.css";
import DialogIcon from "./dialogs/DialogIcon.vue";
import { DEFAULT_ICONS } from "./dialogs/dialogText";
import { type ValidatingForm, focusFirstError, focusFirstField, isSubmitShortcut } from "./dialogs/formKeys";
import { fmt } from "./lists/listText";
import { useShellText } from "./shell/shellText";

/**
 * The card of a public page (sign-in, invitation, reset): a heading `h1` with an icon, an inline error, the fields
 * (default slot) and one primary action. Enter in a field and Ctrl/Cmd+Enter submit; a submit is dropped while `busy`
 * or not `valid`, and fields with `rules` show their messages first (a submit with errors focuses the first field
 * in error); the first field has the focus when the card appears (give each step its own `key`). Slots: `brand`
 * (centred above the card: a logo), `actions` (before the primary button: a secondary link). The page title and the
 * `v-main` around it stay with the app.
 */
const props = withDefaults(
  defineProps<{ title: string; icon?: string | undefined; submitLabel: string; busy?: boolean; valid?: boolean; error?: string | undefined; submitIcon?: string | undefined }>(),
  { icon: undefined, busy: false, valid: true, error: undefined, submitIcon: undefined },
);
const emit = defineEmits<{ submit: [] }>();
const text = useShellText();
const titleId = useId();
const formEl = ref<(ValidatingForm & { $el: HTMLElement }) | null>(null);

async function submit(): Promise<void> {
  if (props.busy || !props.valid) return;
  if (await focusFirstError(formEl.value)) emit("submit");
}
function onKeydown(event: KeyboardEvent): void {
  if (!isSubmitShortcut(event)) return;
  event.preventDefault();
  void submit();
}
onMounted(() => {
  void nextTick(() => {
    focusFirstField(formEl.value?.$el);
  });
});
</script>

<template>
  <div class="ui-auth">
    <div v-if="$slots['brand']" class="ui-auth__brand" data-testid="auth-brand"><slot name="brand" /></div>
    <v-card max-width="460" class="mx-auto" role="group" :aria-labelledby="titleId" data-testid="auth-card">
      <v-form ref="formEl" @submit.prevent="submit" @keydown="onKeydown">
        <v-card-title class="d-flex align-center ga-2 text-wrap">
          <v-icon v-if="icon" :icon="icon" color="primary" aria-hidden="true" />
          <h1 :id="titleId" class="ui-auth__title">{{ title }}</h1>
        </v-card-title>
        <v-card-text>
          <v-alert v-if="error" type="error" variant="tonal" density="comfortable" class="mb-4" role="alert" data-testid="auth-error">{{ error }}</v-alert>
          <slot />
        </v-card-text>
        <v-card-actions class="flex-wrap">
          <span class="ui-auth__hint text-medium-emphasis ms-2">{{ fmt(text.submitHint, { n: submitLabel.toLowerCase() }) }}</span>
          <v-spacer />
          <slot name="actions" />
          <v-btn type="submit" color="primary" variant="flat" :disabled="!valid" :loading="busy" data-testid="auth-submit">
            <template #prepend><DialogIcon :icon="submitIcon ?? DEFAULT_ICONS.confirm" /></template>
            {{ submitLabel }}
          </v-btn>
        </v-card-actions>
      </v-form>
    </v-card>
  </div>
</template>
