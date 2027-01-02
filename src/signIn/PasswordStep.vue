<script setup lang="ts" generic="S">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from "vue";

import { vSaid } from "../shell/announce";
import { passkeyProblem, type PasskeyEnvironment } from "../credentials/credentials";
import { conditionalPasskeyAvailable, getPasskey, type PasskeyCredentialJSON } from "../credentials/webauthn";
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

const filled = (): SignInValues => Object.fromEntries(props.fields.map((field) => [field.name, (values[field.name] ?? "").trim()]));
const missing = (field: SignInField): boolean => asked.value && field.neededForPasskey === true && (values[field.name] ?? "").trim() === "";
const valid = computed(() => Object.values(filled()).every((value) => value !== "") && identifier.value.trim() !== "" && password.value !== "");
const conditionalAllowed = computed(
  () => props.api.passkey !== undefined && passkeyProblem(props.rpId, props.env) === null && !props.fields.some((field) => field.neededForPasskey === true),
);

let conditional: AbortController | null = null;
let alive = true;

function cancelConditional(): void {
  conditional?.abort();
  conditional = null;
}

/** One way of signing in at a time. A refused or cancelled one leaves the step, so autofill is offered again. */
async function attempt(work: () => Promise<void>): Promise<void> {
  await run(work);
  if (error.value !== undefined || cancelled.value) void startConditional();
}

async function startConditional(): Promise<void> {
  const way = props.api.passkey;
  if (!alive || way === undefined || !conditionalAllowed.value) return;
  cancelConditional();
  // Set before the first await, so that another way of signing in can cancel a request that has not started yet.
  const controller = new AbortController();
  conditional = controller;
  let credential: PasskeyCredentialJSON;
  try {
    if (!(await conditionalPasskeyAvailable()) || controller.signal.aborted) return;
    const options = await way.options(filled());
    if (controller.signal.aborted) return;
    credential = await getPasskey(options, controller.signal, "conditional");
  } catch {
    // Cancelled because the user chose another way, or background autofill is unavailable: stay quiet.
    return;
  } finally {
    if (conditional === controller) conditional = null;
  }
  if (controller.signal.aborted) return;
  void attempt(async () => {
    emit("signedIn", await way.signIn(credential, filled()));
  });
}

onMounted(() => {
  void startConditional();
});
onBeforeUnmount(() => {
  alive = false;
  cancelConditional();
});

function submit(): void {
  if (busy.value) return;
  asked.value = false;
  cancelConditional();
  void attempt(async () => {
    emit("password", await props.api.password({ identifier: identifier.value.trim(), password: password.value, fields: filled() }));
  });
}

function passkey(): void {
  const way = props.api.passkey;
  asked.value = true;
  if (busy.value || way === undefined || props.fields.some(missing)) return;
  cancelConditional();
  void attempt(async () => {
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
  <UiAuthCard :title="text.signInTitle" :submit-label="text.signInSubmit" :busy="busy" :valid="valid" :error="error" @submit="submit">
    <v-alert v-if="notice" type="info" :icon="vuetifyIcon(resolve('info'))" variant="tonal" class="mb-4" v-said role="status" aria-live="off" data-testid="sign-in-notice">{{ notice }}</v-alert>
    <UiTextField
      v-for="field in fields"
      :key="field.name"
      :id="`sign-in-field-${field.name}`"
      :model-value="values[field.name] ?? ''"
      @update:model-value="(value: string) => (values[field.name] = value)"
      :label="field.label"
      :hint="field.hint"
      :error="missing(field) ? fmt(text.signInNeedField, { n: field.label }) : undefined"
      :name="field.name"
      :autocomplete="field.autocomplete ?? 'on'"
      required
    />
    <UiTextField
      id="sign-in-username"
      v-model="identifier"
      kind="username"
      :type="identifierType"
      :label="text.signInIdentifier"
      name="username"
      :autocomplete="conditionalAllowed ? 'username webauthn' : 'username'"
      required
    />
    <UiPasswordField id="sign-in-password" v-model="password" :label="text.signInPassword" name="password" autocomplete="current-password" required />
    <!-- Outside the form: an automatic click cannot pick it. -->
    <template v-if="api.passkey" #after>
      <UiPasskeySignInButton :rp-id="rpId" :env="env" :busy="busy" :status="waiting ? 'waiting' : cancelled ? 'cancelled' : null" @sign-in="passkey" />
    </template>
  </UiAuthCard>
</template>
