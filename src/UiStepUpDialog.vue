<script setup lang="ts">
import { computed, ref, useId, watch } from "vue";

import "./shell/shell.css";
import "./credentials/credentials.css";
import { vSaid } from "./shell/announce";
import { useDialogConfig } from "./dialogs/dialogText";
import { passkeyProblem, passkeyProblemText } from "./credentials/credentials";
import type { PasskeyEnvironment, PasskeyProblem, StepUpMethod } from "./credentials/credentials";
import { useShellText } from "./shell/shellText";
import UiFormDialog from "./UiFormDialog.vue";
import UiPasswordField from "./UiPasswordField.vue";
import UiTextField from "./UiTextField.vue";

/**
 * A fresh proof before a sensitive change: choose password, authenticator code or passkey (only the `methods` the person
 * has) and confirm. It calls no API: it emits `password` (the text), `totp` (6 digits) or `passkey`, and the app proves it,
 * then closes the dialog (`v-model`) or sets `error`. Built on `UiFormDialog`: Enter or Ctrl+Enter submits, Esc and Cancel
 * close (not while `busy`), the focus starts in the field. The secret is cleared on close and after each submit. The
 * passkey method is feature-detected like `UiPasskeySignInButton`; when it cannot work it stays listed, disabled, with the
 * reason. Texts come from `uiShellConfigKey` (`credStep*`, `credMethod*`); `title` and `intro` replace the two general
 * ones, and the default slot (what the change is about) comes before the method and the field.
 */
const props = withDefaults(
  defineProps<{
    methods?: readonly StepUpMethod[];
    rpId?: string;
    busy?: boolean;
    error?: string | undefined;
    problem?: PasskeyProblem | null | undefined;
    env?: PasskeyEnvironment | undefined;
    name?: string;
    title?: string | undefined;
    intro?: string | undefined;
  }>(),
  { methods: () => ["password"], rpId: "", busy: false, error: undefined, problem: undefined, env: undefined, name: "step-up", title: undefined, intro: undefined },
);
const open = defineModel<boolean>({ required: true });
const emit = defineEmits<{ password: [password: string]; totp: [code: string]; passkey: [] }>();
const text = useShellText();
const { icons } = useDialogConfig();
const uid = useId();
const secret = ref("");

const found = computed(() => (props.problem !== undefined ? props.problem : passkeyProblem(props.rpId, props.env)));
const passkeyReason = computed(() => (found.value === null ? "" : passkeyProblemText(found.value, text, props.rpId)));
const usable = (m: StepUpMethod): boolean => m !== "passkey" || found.value === null;
// The first method the person has that can work here: a passkey that cannot work is never the preselected one.
const firstUsable = (): StepUpMethod => props.methods.find(usable) ?? props.methods[0] ?? "password";
const method = ref<StepUpMethod>(firstUsable());
// A later change of `methods` (or of the passkey check) that leaves the chosen method unusable moves the choice.
watch([() => props.methods, found], () => {
  if (!props.methods.includes(method.value) || !usable(method.value)) method.value = firstUsable();
});
const label = (m: StepUpMethod): string => (m === "password" ? text.credMethodPassword : m === "totp" ? text.credMethodTotp : text.credMethodPasskey);
const valid = computed(() => {
  if (method.value === "password") return secret.value !== "";
  if (method.value === "totp") return /^\d{6}$/u.test(secret.value.trim());
  return found.value === null;
});

watch(open, (now) => {
  if (!now) secret.value = "";
});
watch(method, () => {
  secret.value = "";
});

function submit(): void {
  if (!valid.value) return;
  const value = secret.value;
  secret.value = "";
  if (method.value === "password") emit("password", value);
  else if (method.value === "totp") emit("totp", value.trim());
  else emit("passkey");
}
</script>

<template>
  <UiFormDialog v-model="open" :name="name" :title="title ?? text.credStepTitle" :intro="intro ?? text.credStepIntro" :submit-label="text.credStepConfirm" :busy="busy" :valid="valid" :error="error" :icon="icons.shieldKey" :submit-icon="icons.confirm" @submit="submit">
    <slot />
    <fieldset v-if="methods.length > 1" class="ui-stepup__methods">
      <legend>{{ text.credStepMethod }}</legend>
      <label v-for="m in methods" :key="m" class="ui-stepup__method">
        <input v-model="method" type="radio" :name="`${uid}-method`" :value="m" :disabled="!usable(m) || busy" :aria-describedby="usable(m) ? undefined : `${uid}-why`" :data-testid="`step-up-${m}`" />
        {{ label(m) }}
      </label>
    </fieldset>
    <UiPasswordField v-if="method === 'password'" id="step-up-password" v-model="secret" name="current-password" :label="text.credMethodPassword" autocomplete="current-password" required data-first-focus data-testid="step-up-password" />
    <UiTextField v-else-if="method === 'totp'" id="step-up-otp" v-model="secret" kind="code" name="otp" maxlength="6" :label="text.credMethodTotp" data-first-focus data-testid="step-up-totp" />
    <p v-else class="ui-creds__note">{{ text.credStepPasskeyHint }}</p>
    <p v-if="methods.includes('passkey') && found !== null" :id="`${uid}-why`" class="ui-passkey__reason" v-said role="status" aria-live="off" data-testid="step-up-unsupported">{{ passkeyReason }}</p>
  </UiFormDialog>
</template>
