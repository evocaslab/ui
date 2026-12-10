<script setup lang="ts" generic="S">
import { computed, shallowRef } from "vue";

import "./shell/shell.css";
import "./signIn/signIn.css";
import type { PasskeyEnvironment, SignInFactor } from "./credentials/credentials";
import { useShellText } from "./shell/shellText";
import EnrolStep from "./signIn/EnrolStep.vue";
import PasswordStep from "./signIn/PasswordStep.vue";
import SecondStep from "./signIn/SecondStep.vue";
import type { EnrolKind, SignInApi, SignInDone, SignInField, SignInNext } from "./signIn/types";
import UiRecoveryCodesStep from "./UiRecoveryCodesStep.vue";

/**
 * The sign-in page as one flow on one route: the password (or a passkey), then the second step or the first enrolment of
 * a second factor, then the recovery codes, then `done` with the app's session. The calls are `api` (see `SignInApi`);
 * `errorText` turns what a call threw into a sentence and `isExpired` says that the unfinished sign-in is gone, which
 * starts over. The pending token stays in memory, never in the address. The page title, the `v-main` around the flow,
 * the redirect after `done` and the translations stay with the app (`uiShellConfigKey`: `signIn*`, `second*`, `enrol*`,
 * `codes*`). Slot `brand`: a logo above every step.
 */
const props = withDefaults(
  defineProps<{
    api: SignInApi<S>;
    errorText: (error: unknown) => string;
    isExpired?: ((error: unknown) => boolean) | undefined;
    /** Extra required fields above the account name. */
    fields?: readonly SignInField[];
    identifierType?: "email" | "text";
    /** A note on the first step, such as "your session ended". */
    notice?: string | undefined;
    /** The ways offered at the first enrolment, in this order (and only those the `api` can do). */
    enrolKinds?: readonly EnrolKind[];
    recoveryFilename?: string | undefined;
    rpId?: string;
    env?: PasskeyEnvironment | undefined;
  }>(),
  { isExpired: undefined, fields: () => [], identifierType: "email", notice: undefined, enrolKinds: () => ["totp", "passkey", "securityKey"], recoveryFilename: undefined, rpId: "", env: undefined },
);
const emit = defineEmits<{ done: [session: S] }>();
const text = useShellText();

type Step =
  | { name: "password"; expired: boolean }
  | { name: "second"; pending: string; factors: readonly SignInFactor[] }
  | { name: "enrol"; pending: string }
  | { name: "codes"; session: S; codes: readonly string[] };

const step = shallowRef<Step>({ name: "password", expired: false });
const note = computed(() => (step.value.name === "password" && step.value.expired ? text.signInExpired : props.notice));

function signedIn(done: SignInDone<S>): void {
  if (done.recoveryCodes && done.recoveryCodes.length > 0) step.value = { name: "codes", session: done.session, codes: done.recoveryCodes };
  else emit("done", done.session);
}

function afterPassword(result: SignInNext<S>): void {
  if (result.next === "done") signedIn(result);
  else if (result.next === "enrol") step.value = { name: "enrol", pending: result.pending };
  else step.value = { name: "second", pending: result.pending, factors: result.factors };
}

function restart(expired = false): void {
  step.value = { name: "password", expired };
}

// The pending sign-in is gone: nothing on this step can work any more.
function failed(error: unknown): void {
  if (props.isExpired?.(error) === true) restart(true);
}
</script>

<template>
  <div class="ui-signin">
    <div v-if="$slots['brand']" class="ui-signin__brand"><slot name="brand" /></div>
    <PasswordStep
      v-if="step.name === 'password'"
      :api="api"
      :error-text="errorText"
      :fields="fields"
      :identifier-type="identifierType"
      :notice="note"
      :rp-id="rpId"
      :env="env"
      @password="afterPassword"
      @signed-in="signedIn"
    />
    <SecondStep
      v-else-if="step.name === 'second'"
      :api="api"
      :error-text="errorText"
      :pending="step.pending"
      :factors="step.factors"
      :rp-id="rpId"
      :env="env"
      @signed-in="signedIn"
      @restart="restart()"
      @failed="failed"
    />
    <EnrolStep
      v-else-if="step.name === 'enrol'"
      :api="api"
      :error-text="errorText"
      :pending="step.pending"
      :kinds="enrolKinds"
      :rp-id="rpId"
      :env="env"
      @signed-in="signedIn"
      @restart="restart()"
      @failed="failed"
    />
    <UiRecoveryCodesStep v-else :codes="step.codes" :filename="recoveryFilename" @done="emit('done', step.session)" />
  </div>
</template>
