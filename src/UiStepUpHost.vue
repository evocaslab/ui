<script setup lang="ts">
import { computed, onBeforeUnmount, watch } from "vue";

import type { PasskeyEnvironment } from "./credentials/credentials";
import { getPasskey, type PasskeyCredentialJSON } from "./credentials/webauthn";
import { useShellText } from "./shell/shellText";
import type { StepUp } from "./signIn/stepUp";
import { useAsyncAction } from "./signIn/useAsyncAction";
import UiStepUpDialog from "./UiStepUpDialog.vue";

/**
 * Mounted once by the app: shows `UiStepUpDialog` whenever `stepUp.request()` (see `createStepUp`) is waiting, proves the
 * chosen method with the app's calls and answers the request. A call that throws keeps the dialog open with
 * `errorText(error)`; closing it, or unmounting the host, answers `false`.
 */
const props = withDefaults(
  defineProps<{
    stepUp: StepUp;
    prove: {
      password?: ((password: string) => Promise<unknown>) | undefined;
      totp?: ((code: string) => Promise<unknown>) | undefined;
      passkey?:
        | {
            options: () => Promise<PublicKeyCredentialRequestOptionsJSON>;
            verify: (credential: PasskeyCredentialJSON) => Promise<unknown>;
          }
        | undefined;
    };
    errorText: (error: unknown) => string;
    rpId?: string;
    env?: PasskeyEnvironment | undefined;
  }>(),
  { rpId: "", env: undefined },
);
const text = useShellText();
const { busy, error, cancelled, clear, run } = useAsyncAction((caught) => props.errorText(caught));
// A method the app cannot prove is not offered.
const methods = computed(() => props.stepUp.state.methods.filter((method) => props.prove[method] !== undefined));

watch(
  () => props.stepUp.state.open,
  (open) => {
    if (!open) return;
    clear();
    if (methods.value.length === 0) props.stepUp.finish(false);
  },
  { immediate: true },
);
onBeforeUnmount(() => {
  if (props.stepUp.state.open) props.stepUp.finish(false);
});

function attempt(proof: () => Promise<unknown>): void {
  void run(async () => {
    await proof();
    props.stepUp.finish(true);
  });
}

function password(value: string): void {
  const check = props.prove.password;
  if (check) attempt(() => check(value));
}

function totp(code: string): void {
  const check = props.prove.totp;
  if (check) attempt(() => check(code));
}

function passkey(): void {
  const way = props.prove.passkey;
  if (way) attempt(async () => way.verify(await getPasskey(await way.options())));
}

function close(open: boolean): void {
  if (!open) props.stepUp.finish(false);
}
</script>

<template>
  <!-- The dialog picks its first method when it is created, so it is created with the methods known. -->
  <UiStepUpDialog
    v-if="methods.length > 0"
    :key="methods.join()"
    :model-value="stepUp.state.open"
    :methods="methods"
    :rp-id="rpId"
    :env="env"
    :busy="busy"
    :error="cancelled ? text.credCancelled : error"
    @update:model-value="close"
    @password="password"
    @totp="totp"
    @passkey="passkey"
  />
</template>
