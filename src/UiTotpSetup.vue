<script setup lang="ts">
import "./shell/shell.css";
import { computed } from "vue";

import { useShellText } from "./shell/shellText";
import UiCopyButton from "./UiCopyButton.vue";
import UiTextField from "./UiTextField.vue";

/**
 * The authenticator step of a sign-up: the QR code, the secret to type by hand and the 6-digit code field. The page owns
 * the call: this form only collects the code (`v-model:code`) and emits `submit` once it is six digits. The QR is the
 * server's SVG text shown as an `<img>` data URI (an image never runs scripts and the text is never put into the page as
 * HTML) on a white quiet zone in every theme. `busy` disables the button and marks the form `aria-busy`; `error` shows
 * under the code. `bare` leaves out the `<form>` and the button (a plain `div` with the QR, the secret and the code field),
 * so it can sit inside a host form such as `UiAuthCard` or `UiFormDialog`: that form's own submit button sends it, and
 * `v-model:code` still holds the code (the field is named `otp`). Texts come from `uiShellConfigKey`.
 */
const props = defineProps<{ qrSvg: string; secret: string; busy?: boolean; error?: string | undefined; bare?: boolean }>();
const code = defineModel<string>("code", { default: "" });
const emit = defineEmits<{ submit: [] }>();
const text = useShellText();
const qrSrc = computed(() => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(props.qrSvg)}`);
const valid = computed(() => /^\d{6}$/u.test(code.value.trim()));
const onFormSubmit = (event: Event) => {
  event.preventDefault();
  if (valid.value && props.busy !== true) emit("submit");
};
</script>

<template>
  <component :is="bare === true ? 'div' : 'form'" class="ui-totp" :aria-busy="busy === true" v-bind="bare === true ? {} : { onSubmit: onFormSubmit }">
    <p>{{ text.totpIntro }}</p>
    <img class="ui-totp__qr" :src="qrSrc" :alt="text.totpQrAlt" width="200" height="200" />
    <div class="ui-totp__secret">
      <span>{{ text.totpSecret }}</span>
      <code>{{ secret }}</code>
      <UiCopyButton :value="secret" :label="text.totpSecret" />
    </div>
    <UiTextField v-model="code" kind="code" name="otp" maxlength="6" :label="text.totpCode" :error="error" />
    <button v-if="bare !== true" type="submit" class="ui-btn" :disabled="!valid || busy === true">{{ text.totpConfirm }}</button>
  </component>
</template>
