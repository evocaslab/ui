<script setup lang="ts" generic="S">
import { reactive, ref, useTemplateRef } from "vue";

import type { PasskeyEnvironment } from "../credentials/credentials";
import { getPasskey } from "../credentials/webauthn";
import { useUiIcons, vuetifyIcon } from "../icons";
import { fmt } from "../lists/listText";
import { useShellText } from "../shell/shellText";
import UiAuthCard from "../UiAuthCard.vue";
import UiPasskeySignInButton from "../UiPasskeySignInButton.vue";
import UiPasswordField from "../UiPasswordField.vue";
import UiTextField from "../UiTextField.vue";
import type { SignInApi, SignInDone, SignInField, SignInNext, SignInValues } from "./types";
import { useAsyncAction } from "./useAsyncAction";

const props = defineProps<{
  api: SignInApi<S>;
  errorText: (error: unknown) => string;
  fields: readonly SignInField[];
  identifierType: "email" | "text";
  notice: string | undefined;
  rpId: string;
  env: PasskeyEnvironment | undefined;
}>();
const emit = defineEmits<{ password: [result: SignInNext<S>]; signedIn: [done: SignInDone<S>] }>();

const text = useShellText();
const resolve = useUiIcons();
const values = reactive<Record<string, string>>({});
const identifier = ref("");
const password = ref("");
const { busy, error, cancelled, run } = useAsyncAction((caught) => props.errorText(caught));
const waiting = ref(false);
const asked = ref(false);
const stepEl = useTemplateRef<HTMLElement>("stepEl");

const filled = (): SignInValues => Object.fromEntries(props.fields.map((field) => [field.name, (values[field.name] ?? "").trim()]));
const missing = (field: SignInField): boolean => asked.value && field.neededForPasskey === true && (values[field.name] ?? "").trim() === "";

function readInput(root: HTMLElement, name: string): string | undefined {
  const field = Array.from(root.querySelectorAll<HTMLInputElement>("input[name]")).find((el) => el.getAttribute("name") === name);
  return field?.value;
}

// Read the fields' real DOM values so a fill without `input` events or in the same tick still signs in.
function syncFromDom(): void {
  const root = stepEl.value;
  if (!root) return;
  for (const field of props.fields) {
    const dom = readInput(root, field.name);
    if (dom !== undefined && dom !== (values[field.name] ?? "")) values[field.name] = dom;
  }
  const domId = readInput(root, "username");
  if (domId !== undefined && domId !== identifier.value) identifier.value = domId;
  const domPw = readInput(root, "password");
  if (domPw !== undefined && domPw !== password.value) password.value = domPw;
}

function submit(): void {
  asked.value = false;
  syncFromDom();
  const extra = filled();
  const id = identifier.value.trim();
  const pw = password.value;
  if (Object.values(extra).some((value) => value === "") || id === "" || pw === "") return;
  void run(async () => {
    emit("password", await props.api.password({ identifier: id, password: pw, fields: extra }));
  });
}

function passkey(): void {
  const way = props.api.passkey;
  asked.value = true;
  if (way === undefined || props.fields.some(missing)) return;
  void run(async () => {
    waiting.value = true;
    try {
      const fields = filled();
      emit("signedIn", await way.signIn(await getPasskey(await way.options(fields)), fields));
    } finally {
      waiting.value = false;
    }
  });
}
</script>

<template>
  <div ref="stepEl" class="ui-signin__step">
    <UiAuthCard :title="text.signInTitle" :submit-label="text.signInSubmit" :busy="busy" :error="error" @submit="submit">
      <v-alert v-if="notice" type="info" :icon="vuetifyIcon(resolve('info'))" variant="tonal" class="mb-4" role="status" data-testid="sign-in-notice">{{ notice }}</v-alert>
      <UiTextField
        v-for="field in fields"
        :key="field.name"
        :model-value="values[field.name] ?? ''"
        @update:model-value="(value: string) => (values[field.name] = value)"
        :label="field.label"
        :hint="field.hint"
        :error="missing(field) ? fmt(text.signInNeedField, { n: field.label }) : undefined"
        :name="field.name"
        :autocomplete="field.autocomplete ?? 'on'"
        required
      />
      <UiTextField v-model="identifier" kind="username" :type="identifierType" :label="text.signInIdentifier" name="username" required />
      <UiPasswordField v-model="password" :label="text.signInPassword" name="password" autocomplete="current-password" required />
      <UiPasskeySignInButton
        v-if="api.passkey"
        class="ui-signin__more"
        :rp-id="rpId"
        :env="env"
        :busy="busy"
        :status="waiting ? 'waiting' : cancelled ? 'cancelled' : null"
        @sign-in="passkey"
      />
    </UiAuthCard>
  </div>
</template>
