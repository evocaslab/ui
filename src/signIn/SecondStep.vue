<script setup lang="ts" generic="S">
import { computed, ref, useTemplateRef, watch } from "vue";

import "../credentials/credentials.css";
import { passkeyProblem, passkeyProblemText, type PasskeyEnvironment, type SignInFactor } from "../credentials/credentials";
import { getPasskey } from "../credentials/webauthn";
import { useShellText } from "../shell/shellText";
import UiAuthCard from "../UiAuthCard.vue";
import UiSignInMethodSwitch from "../UiSignInMethodSwitch.vue";
import UiTextField from "../UiTextField.vue";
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
const { busy, error, cancelled, clear, run } = useAsyncAction(
  (caught) => props.errorText(caught),
  (caught) => {
    emit("failed", caught);
  },
);
const stepEl = useTemplateRef<HTMLElement>("stepEl");
const problem = computed(() => (method.value === "passkey" ? passkeyProblem(props.rpId, props.env) : null));
const reason = computed(() => (problem.value === null ? "" : passkeyProblemText(problem.value, text, props.rpId)));
// Keep the submit button enabled for code entry so a fill and submit in the same tick still fires.
const canSubmit = computed(() => (method.value === "passkey" ? problem.value === null : method.value !== undefined));

watch(method, () => {
  code.value = "";
  clear();
});

// Read the field's real DOM value so a fill without `input` events or in the same tick still signs in.
function syncFromDom(): void {
  const root = stepEl.value;
  if (!root) return;
  const name = method.value === "totp" ? "otp" : method.value === "recovery" ? "recovery-code" : undefined;
  if (name === undefined) return;
  const field = Array.from(root.querySelectorAll<HTMLInputElement>("input[name]")).find((el) => el.getAttribute("name") === name);
  if (field && field.value !== code.value) code.value = field.value;
}

function submit(): void {
  const second = props.api.second;
  if (method.value === "passkey") {
    const way = second?.passkey;
    if (way) void run(async () => emit("signedIn", await way.signIn(props.pending, await getPasskey(await way.options(props.pending)))));
    return;
  }
  syncFromDom();
  const trimmed = code.value.trim();
  if (method.value === "totp" && !/^\d{6}$/u.test(trimmed)) return;
  if (method.value === "recovery" && trimmed === "") return;
  const check = method.value === "totp" ? second?.totp : second?.recovery;
  if (check) void run(async () => emit("signedIn", await check(props.pending, trimmed)));
}
</script>

<template>
  <!-- With no code to type, the card's own submit asks for the passkey. -->
  <div ref="stepEl" class="ui-signin__step">
    <UiAuthCard :title="text.secondTitle" :submit-label="method === 'passkey' ? text.secondUsePasskey : text.secondSubmit" :busy="busy" :valid="canSubmit" :error="error" @submit="submit">
      <p class="ui-signin__note">{{ text.secondIntro }}</p>
      <UiTextField v-if="method === 'totp'" key="totp" v-model="code" kind="code" name="otp" maxlength="6" :label="text.secondCode" />
      <UiTextField v-else-if="method === 'recovery'" key="recovery" v-model="code" name="recovery-code" autocomplete="off" autocapitalize="none" spellcheck="false" :label="text.secondRecoveryCode" />
      <template v-else-if="method === 'passkey'">
        <p v-if="problem !== null" class="ui-passkey__reason" role="status" data-testid="passkey-unsupported">{{ reason }}</p>
        <p v-else-if="busy || cancelled" class="ui-passkey__reason" role="status" :data-testid="busy ? 'passkey-waiting' : 'passkey-cancelled'">{{ busy ? text.credWaiting : text.credCancelled }}</p>
        <p v-else class="ui-creds__note">{{ text.credStepPasskeyHint }}</p>
      </template>
      <UiSignInMethodSwitch v-model="method" class="ui-signin__more" :methods="offered" :disabled="busy" />
    </UiAuthCard>
    <!-- Outside the form so an automatic submit cannot pick "Start again" before the submit button. -->
    <div class="ui-signin__restart">
      <v-btn type="button" variant="text" data-testid="sign-in-restart" @click="emit('restart')">{{ text.signInStartAgain }}</v-btn>
    </div>
  </div>
</template>
