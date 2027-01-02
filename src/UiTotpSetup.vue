<script setup lang="ts">
import "./shell/shell.css";
import { computed, nextTick, ref, useId, useTemplateRef, watch } from "vue";

import { useShellText } from "./shell/shellText";
import { SUBMIT_MARKER, readFields, useNativeSubmit } from "./signIn/autoSubmit";
import { isValidOtpCode } from "./signIn/otp";
import UiCopyButton from "./UiCopyButton.vue";
import UiTextField from "./UiTextField.vue";

/**
 * The authenticator step of a sign-up: the QR code, the secret to type by hand and the 6-digit code field. The page owns
 * the call: this form only collects the code (`v-model:code`) and emits `submit` once it is six digits. The QR is the
 * server's SVG text shown as an `<img>` data URI (an image never runs scripts and the text is never put into the page as
 * HTML) on a white quiet zone in every theme. `busy` disables the button and marks the form `aria-busy`; `error` shows
 * under the code. `bare` leaves out the `<form>` and the button (a plain `div` with the QR, the secret and the code field),
 * so it can sit inside a host form such as `UiAuthCard` or `UiFormDialog`: that form's own submit button sends it, and
 * `v-model:code` still holds the code (the field is named `otp`). The code field's id is unique by default; a page with
 * one such form passes `code-id` to fix it. Texts come from `uiShellConfigKey`.
 */
const props = defineProps<{ qrSvg: string; secret: string; busy?: boolean; error?: string | undefined; bare?: boolean; codeId?: string | undefined }>();
const code = defineModel<string>("code", { default: "" });
const emit = defineEmits<{ submit: [] }>();
const text = useShellText();
const qrSrc = computed(() => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(props.qrSvg)}`);
const valid = computed(() => isValidOtpCode(code.value));
const localError = ref<string | undefined>(undefined);
watch(code, () => {
  localError.value = undefined;
});
const root = useTemplateRef<HTMLElement>("root");
const id = useId();
// As on `UiAuthCard`: read what the field shows, then check it.
async function send(): Promise<void> {
  readFields(root.value);
  await nextTick();
  if (props.busy === true) return;
  if (!valid.value) {
    localError.value = text.totpInvalid;
    root.value?.querySelector<HTMLInputElement>('input[name="otp"]')?.focus();
    return;
  }
  localError.value = undefined;
  emit("submit");
}
const { method } = useNativeSubmit(id, () => void send());
const onFormSubmit = (event: Event) => {
  event.preventDefault();
  void send();
};
</script>

<template>
  <component :is="bare === true ? 'div' : 'form'" ref="root" class="ui-totp" :aria-busy="busy === true" v-bind="bare === true ? {} : { method, onSubmit: onFormSubmit }">
    <p>{{ text.totpIntro }}</p>
    <img class="ui-totp__qr" :src="qrSrc" :alt="text.totpQrAlt" width="200" height="200" />
    <div class="ui-totp__secret">
      <span>{{ text.totpSecret }}</span>
      <code>{{ secret }}</code>
      <UiCopyButton :value="secret" :label="text.totpSecret" />
    </div>
    <UiTextField :id="codeId ?? `totp-code-${id}`" v-model="code" kind="code" name="otp" :label="text.totpCode" :error="error ?? localError" />
    <button v-if="bare !== true" type="submit" class="ui-btn" :disabled="!valid || busy === true">{{ text.totpConfirm }}</button>
    <input v-if="bare !== true" type="hidden" :name="SUBMIT_MARKER" :value="id" />
  </component>
</template>
