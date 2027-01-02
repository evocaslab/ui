<script setup lang="ts" generic="S">
import { computed, ref, watch } from "vue";

import "../credentials/credentials.css";
import { passkeyProblem, passkeyProblemText, type PasskeyEnvironment, type SignInFactor } from "../credentials/credentials";
import { getPasskey } from "../credentials/webauthn";
import { useShellText } from "../shell/shellText";
import UiAuthCard from "../UiAuthCard.vue";
import UiSignInMethodSwitch from "../UiSignInMethodSwitch.vue";
import UiTextField from "../UiTextField.vue";
import { isValidOtpCode, normalizeOtpCode } from "./otp";
import type { SignInApi, SignInDone } from "./types";
import { useAsyncAction } from "./useAsyncAction";

const props = defineProps<{
  api: SignInApi<S>;
  errorText: (error: unknown) => string;
  pending: string;
  factors: readonly SignInFactor[];
  rpId: string;
  env: PasskeyEnvironment | undefined;
}>();
const emit = defineEmits<{ signedIn: [done: SignInDone<S>]; restart: []; failed: [error: unknown] }>();

const text = useShellText();
// The order is the one of preference; only what the server named and the app can prove is offered.
const offered = computed(() => (["totp", "passkey", "recovery"] as const).filter((way) => props.factors.includes(way) && props.api.second?.[way] !== undefined));
const method = ref<SignInFactor | undefined>(offered.value[0]);
const code = ref("");
const codeError = ref<string | undefined>(undefined);
const { busy, error, cancelled, clear, run } = useAsyncAction(
  (caught) => props.errorText(caught),
  (caught) => {
    emit("failed", caught);
  },
);
const problem = computed(() => (method.value === "passkey" ? passkeyProblem(props.rpId, props.env) : null));
const reason = computed(() => (problem.value === null ? "" : passkeyProblemText(problem.value, text, props.rpId)));
const valid = computed(() => {
  if (method.value === "totp") return isValidOtpCode(code.value);
  if (method.value === "recovery") return code.value.trim() !== "";
  return method.value === "passkey" && problem.value === null;
});

watch(code, () => {
  codeError.value = undefined;
});
watch(method, () => {
  code.value = "";
  codeError.value = undefined;
  clear();
});

function onInvalid(): void {
  if (method.value !== "totp") return;
  codeError.value = text.totpInvalid;
  document.getElementById("sign-in-otp")?.focus();
}

function submit(): void {
  const second = props.api.second;
  if (method.value === "passkey") {
    const way = second?.passkey;
    if (way) void run(async () => emit("signedIn", await way.signIn(props.pending, await getPasskey(await way.options(props.pending)))));
    return;
  }
  const check = method.value === "totp" ? second?.totp : second?.recovery;
  const value = method.value === "totp" ? normalizeOtpCode(code.value) : code.value.trim();
  if (check) void run(async () => emit("signedIn", await check(props.pending, value)));
}
</script>

<template>
  <!-- With no code to type, the card's own submit asks for the passkey. -->
  <UiAuthCard :title="text.secondTitle" :submit-label="method === 'passkey' ? text.secondUsePasskey : text.secondSubmit" :busy="busy" :valid="valid" :error="error" @submit="submit" @invalid="onInvalid">
    <p class="ui-signin__note">{{ text.secondIntro }}</p>
    <UiTextField v-if="method === 'totp'" id="sign-in-otp" key="totp" v-model="code" kind="code" name="otp" :label="text.secondCode" :error="codeError" />
    <UiTextField v-else-if="method === 'recovery'" id="sign-in-recovery-code" key="recovery" v-model="code" name="recovery-code" autocomplete="off" autocapitalize="none" spellcheck="false" :label="text.secondRecoveryCode" />
    <template v-else-if="method === 'passkey'">
      <p v-if="problem !== null" class="ui-passkey__reason" role="status" data-testid="passkey-unsupported">{{ reason }}</p>
      <p v-else-if="busy || cancelled" class="ui-passkey__reason" role="status" :data-testid="busy ? 'passkey-waiting' : 'passkey-cancelled'">{{ busy ? text.credWaiting : text.credCancelled }}</p>
      <p v-else class="ui-creds__note">{{ text.credStepPasskeyHint }}</p>
    </template>
    <UiSignInMethodSwitch v-model="method" class="ui-signin__more" :methods="offered" :disabled="busy" />
    <!-- Outside the form: an automatic click must not start again. -->
    <template #after>
      <v-btn variant="text" data-testid="sign-in-restart" @click="emit('restart')">{{ text.signInStartAgain }}</v-btn>
    </template>
  </UiAuthCard>
</template>
