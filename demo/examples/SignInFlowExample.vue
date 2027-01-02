<script setup lang="ts">
import { ref } from "vue";

import { UiPasskeyEnrol, UiRecoveryCodesStep, UiSignInFlow, UiTotpEnrol, type SignInApi } from "@evocaslab/ui";

const qr = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#fff"/><rect x="1" y="1" width="3" height="3"/><rect x="6" y="1" width="3" height="3"/><rect x="1" y="6" width="3" height="3"/></svg>';
const codes = ["k4f9-2hq7", "m8xd-4t6w", "p3zv-7r2n"];
const out = ref("");
const part = ref<"totp" | "passkey" | "codes">();

// The calls are the app's; these answer from memory. The password "wrong" and the authenticator code 000000 are
// refused, any other password or code is accepted.
const done = (recoveryCodes?: string[]) => Promise.resolve({ session: "demo", recoveryCodes });
const api: SignInApi<string> = {
  password: ({ identifier, password }) => {
    if (password === "wrong") return Promise.reject(new Error("Wrong email or password."));
    if (identifier.startsWith("new")) return Promise.resolve({ next: "enrol", pending: "demo" });
    return Promise.resolve({ next: "second", pending: "demo", factors: ["totp", "recovery"] });
  },
  second: { totp: (_pending, code) => (code === "000000" ? Promise.reject(new Error("Wrong code.")) : done()), recovery: () => done() },
  enrol: { totp: { start: () => Promise.resolve({ secret: "JBSWY3DPEHPK3PXP", qrSvg: qr }), confirm: () => done(codes) } },
};
// `?passkey` in the address also offers passkeys (the name field's suggestions and a button), with a made-up challenge.
if (new URLSearchParams(window.location.search).has("passkey")) {
  api.passkey = { options: () => Promise.resolve({ challenge: "ZGVtbw", rpId: window.location.hostname }), signIn: () => done() };
}
const errorText = (error: unknown): string => (error instanceof Error ? error.message : "Something went wrong.");
const options = () => Promise.reject(new Error("This demo has no server."));
const secret = () => Promise.resolve({ secret: "JBSWY3DPEHPK3PXP", qrSvg: qr });
const accept = () => Promise.resolve();
</script>

<template>
  <p data-demo-state="sign-in-refused">Try any email and password, or an email that starts with "new" for the first enrolment. The password "wrong" and the authenticator code 000000 are refused.</p>
  <UiSignInFlow :api="api" :error-text="errorText" @done="(session) => (out = `Signed in: ${session}.`)" />
  <p role="status">{{ out }}</p>

  <h2>The pieces on their own</h2>
  <p style="display: flex; flex-wrap: wrap; gap: 0.5rem">
    <button type="button" class="ui-btn" @click="part = 'totp'">Authenticator</button>
    <button type="button" class="ui-btn" @click="part = 'passkey'">Passkey</button>
    <button type="button" class="ui-btn" @click="part = 'codes'">Recovery codes</button>
  </p>
  <UiTotpEnrol v-if="part === 'totp'" :start="secret" :confirm="accept" :error-text="errorText" @enrolled="out = 'Enrolled.'" />
  <UiPasskeyEnrol v-else-if="part === 'passkey'" :options="options" :register="accept" :error-text="errorText" />
  <UiRecoveryCodesStep v-else-if="part === 'codes'" :codes="codes" level="h2" @done="part = undefined" />
</template>
