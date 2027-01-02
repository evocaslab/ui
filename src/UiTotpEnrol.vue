<script setup lang="ts">
import { onMounted, ref, shallowRef } from "vue";

import "./shell/shell.css";
import "./signIn/signIn.css";
import { vSaid } from "./shell/announce";
import { useShellText } from "./shell/shellText";
import type { TotpStart } from "./signIn/types";
import { useAsyncAction } from "./signIn/useAsyncAction";
import UiTotpSetup from "./UiTotpSetup.vue";

/**
 * The whole authenticator enrolment around `UiTotpSetup`: it calls `start` when it appears (with "Try again" when that
 * fails), then `confirm` with the typed code. `errorText` turns what a call threw into the sentence to show; `failed`
 * hands the app the same error (to leave the step when its token has expired); `enrolled` follows a confirmed code.
 */
const props = defineProps<{
  start: () => Promise<TotpStart>;
  confirm: (code: string) => Promise<void>;
  errorText: (error: unknown) => string;
}>();
const emit = defineEmits<{ enrolled: []; failed: [error: unknown] }>();
const text = useShellText();
const { busy, error, run } = useAsyncAction(
  (caught) => props.errorText(caught),
  (caught) => {
    emit("failed", caught);
  },
);
const secret = shallowRef<TotpStart>();
const code = ref("");

function begin(): void {
  void run(async () => {
    secret.value = await props.start();
  });
}

function submit(): void {
  void run(async () => {
    await props.confirm(code.value.trim());
    emit("enrolled");
  });
}

onMounted(begin);
</script>

<template>
  <div>
    <UiTotpSetup v-if="secret" code-id="totp-code" v-model:code="code" :qr-svg="secret.qrSvg" :secret="secret.secret" :busy="busy" :error="error" @submit="submit" />
    <template v-else>
      <p v-if="error" class="ui-signin__error" role="alert">{{ error }}</p>
      <p v-if="busy" v-said role="status" aria-live="off">{{ text.busy }}</p>
      <button v-else type="button" class="ui-btn" data-testid="totp-retry" @click="begin">{{ text.retry }}</button>
    </template>
  </div>
</template>
