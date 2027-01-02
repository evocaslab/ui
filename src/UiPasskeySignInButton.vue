<script setup lang="ts">
import { computed, useId } from "vue";

import "./shell/shell.css";
import "./credentials/credentials.css";
import { vSaid } from "./shell/announce";
import { passkeyProblem, passkeyProblemText } from "./credentials/credentials";
import type { PasskeyEnvironment, PasskeyProblem, PasskeyStatus } from "./credentials/credentials";
import { useShellText } from "./shell/shellText";

/**
 * "Sign in with a passkey": one button that emits `sign-in`; the app runs the ceremony. Same feature detection as
 * `UiPasskeyEnrolButton`: when passkeys cannot work the button is disabled and the reason is written under it, so the
 * person is never left wondering where the option went. `status` ("waiting" while the browser prompt is open,
 * "cancelled" after a cancel or timeout; the app sets it from the ceremony) writes that state under the button. Texts come from `uiShellConfigKey` (`credSignIn`, ...).
 */
const props = withDefaults(
  defineProps<{ rpId?: string; busy?: boolean; label?: string | undefined; problem?: PasskeyProblem | null | undefined; env?: PasskeyEnvironment | undefined; status?: PasskeyStatus | null | undefined }>(),
  { rpId: "", busy: false, label: undefined, problem: undefined, env: undefined, status: null },
);
const emit = defineEmits<{ "sign-in": [] }>();
const text = useShellText();
const uid = useId();
const found = computed(() => (props.problem !== undefined ? props.problem : passkeyProblem(props.rpId, props.env)));
const reason = computed(() => (found.value === null ? "" : passkeyProblemText(found.value, text, props.rpId)));
</script>

<template>
  <div class="ui-passkey" :aria-busy="busy">
    <button type="button" class="ui-btn" :disabled="found !== null || busy" :aria-describedby="found === null ? undefined : `${uid}-why`" data-testid="passkey-sign-in" @click="emit('sign-in')">{{ label ?? text.credSignIn }}</button>
    <p v-if="found !== null" :id="`${uid}-why`" class="ui-passkey__reason" v-said role="status" aria-live="off" data-testid="passkey-unsupported">{{ reason }}</p>
    <p v-else-if="status" class="ui-passkey__reason" v-said role="status" aria-live="off" :data-testid="`passkey-${status}`">{{ status === "waiting" ? text.credWaiting : text.credCancelled }}</p>
  </div>
</template>
