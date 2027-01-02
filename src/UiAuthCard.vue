<script setup lang="ts">
import { nextTick, onMounted, ref, useId } from "vue";

import "./dialogActions.css";
import "./shell/shell.css";
import { type ValidatingForm, focusFirstError, focusFirstField, isSubmitShortcut } from "./dialogs/formKeys";
import { useUiIcons, vuetifyIcon } from "./icons";
import { fmt } from "./lists/listText";
import { useShellText } from "./shell/shellText";
import { SUBMIT_MARKER, readFields, useNativeSubmit } from "./signIn/autoSubmit";

/**
 * The card of a public page (sign-in, invitation, reset): a heading `h1` with an icon, an inline error, the fields
 * (default slot) and one primary action. Enter in a field and Ctrl/Cmd+Enter submit; a submit is dropped while `busy`
 * or not `valid`, and fields with `rules` show their messages first (a submit with errors focuses the first field
 * in error); the first field has the focus when the card appears (give each step its own `key`). Slots: `brand`
 * (centred above the card: a logo), `actions` (before the primary button: a secondary link), `after` (under the form,
 * outside it: other buttons, such as another way to sign in or "Start again"). The page title and the `v-main` around
 * it stay with the app.
 *
 * Password managers: a submit reads what the fields really show, also when they were filled with no `input` event and
 * submitted at once, so the primary button is only `aria-disabled` while not `valid` (a click on it still does
 * nothing then). A native `form.submit()` never loads the page again or puts a value in the address; where the browser
 * has the Navigation API it submits the card. Keep other buttons out of the form (slot `after`), where an automatic
 * click cannot pick them.
 */
const props = withDefaults(
  defineProps<{ title: string; icon?: string | undefined; submitLabel: string; busy?: boolean; valid?: boolean; error?: string | undefined; submitIcon?: string | undefined }>(),
  { icon: undefined, busy: false, valid: true, error: undefined, submitIcon: undefined },
);
const emit = defineEmits<{ submit: []; invalid: [] }>();
const text = useShellText();
const resolve = useUiIcons();
const draw = (icon: string) => vuetifyIcon(resolve(icon));
const titleId = useId();
const formEl = ref<(ValidatingForm & { $el: HTMLElement }) | null>(null);

const { method } = useNativeSubmit(titleId, () => void submit());

async function submit(): Promise<void> {
  if (props.busy) return;
  readFields(formEl.value?.$el);
  // `valid` is the parent's: it follows the values just read only after a render.
  await nextTick();
  if (props.busy) return;
  if (!props.valid) {
    emit("invalid");
    return;
  }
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
      <v-form ref="formEl" :method="method" @submit.prevent="submit" @keydown="onKeydown">
        <v-card-title class="d-flex align-center ga-2 text-wrap">
          <v-icon v-if="icon && draw(icon)" :icon="draw(icon)" color="primary" aria-hidden="true" />
          <h1 :id="titleId" class="ui-auth__title">{{ title }}</h1>
        </v-card-title>
        <v-card-text>
          <v-alert v-if="error" type="error" :icon="draw('error')" variant="tonal" density="comfortable" class="mb-4" role="alert" data-testid="auth-error">{{ error }}</v-alert>
          <slot />
        </v-card-text>
        <v-card-actions class="ui-auth__actions ui-dialog-actions ui-dialog-actions--compact">
          <span class="ui-dialog-actions__hint text-medium-emphasis">{{ fmt(text.submitHint, { n: submitLabel.toLowerCase() }) }}</span>
          <v-spacer />
          <slot name="actions" />
          <!-- Not natively disabled: a password manager clicks in the tick it fills in, before the next render. -->
          <v-btn
            type="submit"
            color="primary"
            variant="flat"
            :prepend-icon="draw(submitIcon ?? 'confirm')"
            :class="{ 'v-btn--disabled': !valid }"
            :aria-disabled="valid ? undefined : 'true'"
            :loading="busy"
            data-testid="auth-submit"
          >{{ submitLabel }}</v-btn>
        </v-card-actions>
        <!-- After the fields: the form's first input stays the first field. -->
        <input type="hidden" :name="SUBMIT_MARKER" :value="titleId" />
      </v-form>
      <v-card-text v-if="$slots['after']" class="pt-0" data-testid="auth-after"><slot name="after" /></v-card-text>
    </v-card>
  </div>
</template>
