<script setup lang="ts">
import { computed, watch } from "vue";

import { useDialogConfig } from "./dialogs/dialogText";
import { useShellText } from "./shell/shellText";
import UiFormDialog from "./UiFormDialog.vue";
import UiTotpSetup from "./UiTotpSetup.vue";

/**
 * A dialog to replace the authenticator app in one step without removing the existing one first: it shows the new QR
 * code, the secret to type by hand and the 6-digit code field (`UiTotpSetup` in `bare` mode) inside `UiFormDialog`,
 * and tells the person their current authenticator keeps working until the new code is confirmed. It calls no API: it
 * emits `submit` with the 6-digit code (`v-model:code`), and `cancel` once on Cancel, Esc or close so the app can drop
 * the parked secret. Texts come from `uiShellConfigKey` (`totpReplace*`, `totp*`).
 */
const props = withDefaults(
  defineProps<{
    qrSvg: string;
    secret: string;
    busy?: boolean;
    error?: string | undefined;
    name?: string;
  }>(),
  { busy: false, error: undefined, name: "totp-replace" },
);
const open = defineModel<boolean>({ required: true });
const code = defineModel<string>("code", { default: "" });
const emit = defineEmits<{ submit: [code: string]; cancel: [] }>();
const text = useShellText();
const { icons } = useDialogConfig();
const valid = computed(() => /^\d{6}$/u.test(code.value.trim()));

watch(open, (now) => {
  if (!now) code.value = "";
});

function onUpdate(value: boolean): void {
  if (!value && props.busy) return;
  const wasOpen = open.value;
  open.value = value;
  if (!value && wasOpen) emit("cancel");
}

function submit(): void {
  if (!valid.value || props.busy) return;
  emit("submit", code.value.trim());
}
</script>

<template>
  <UiFormDialog
    :model-value="open"
    :name="name"
    :title="text.totpReplaceTitle"
    :intro="text.totpReplaceIntro"
    :submit-label="text.totpReplaceConfirm"
    :busy="busy"
    :valid="valid"
    :error="error"
    :icon="icons.shieldKey"
    :submit-icon="icons.confirm"
    @update:model-value="onUpdate"
    @submit="submit"
  >
    <UiTotpSetup v-model:code="code" bare code-id="totp-code" :qr-svg="qrSvg" :secret="secret" :busy="busy" />
  </UiFormDialog>
</template>
