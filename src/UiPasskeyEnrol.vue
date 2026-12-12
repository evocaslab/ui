<script setup lang="ts">
import "./signIn/signIn.css";
import { createPasskey, type PasskeyCredentialJSON } from "./credentials/webauthn";
import type { PasskeyEnvironment } from "./credentials/credentials";
import { useAsyncAction } from "./signIn/useAsyncAction";
import UiPasskeyEnrolButton from "./UiPasskeyEnrolButton.vue";

/**
 * The whole passkey (or security key) enrolment around `UiPasskeyEnrolButton`: it asks `options` for the server's
 * creation options, runs the browser ceremony and hands the credential with its name to `register`. A closed prompt reads
 * "cancelled"; any other failure shows `errorText(error)` and is handed to `failed`. `enrolled` follows a registered
 * credential. `label`, `with-name`, `rp-id` and `env` go to the button.
 */
const props = withDefaults(
  defineProps<{
    options: () => Promise<PublicKeyCredentialCreationOptionsJSON>;
    register: (name: string, credential: PasskeyCredentialJSON) => Promise<void>;
    errorText: (error: unknown) => string;
    label?: string | undefined;
    withName?: boolean;
    rpId?: string;
    env?: PasskeyEnvironment | undefined;
  }>(),
  { label: undefined, withName: true, rpId: "", env: undefined },
);
const emit = defineEmits<{ enrolled: []; failed: [error: unknown] }>();
const { busy, error, cancelled, run } = useAsyncAction(
  (caught) => props.errorText(caught),
  (caught) => {
    emit("failed", caught);
  },
);

function enrol(name: string): void {
  void run(async () => {
    const credential = await createPasskey(await props.options());
    await props.register(name, credential);
    emit("enrolled");
  });
}
</script>

<template>
  <div>
    <p v-if="error" class="ui-signin__error" role="alert">{{ error }}</p>
    <UiPasskeyEnrolButton :label="label" :with-name="withName" :rp-id="rpId" :env="env" :busy="busy" :status="busy ? 'waiting' : cancelled ? 'cancelled' : null" @enrol="enrol" />
  </div>
</template>
