<script setup lang="ts">
import { computed, ref, useId } from "vue";

import "./shell/shell.css";
import "./credentials/credentials.css";
import { vSaid } from "./shell/announce";
import { passkeyProblem, passkeyProblemText } from "./credentials/credentials";
import type { PasskeyEnvironment, PasskeyProblem, PasskeyStatus } from "./credentials/credentials";
import { useShellText } from "./shell/shellText";
import UiTextField from "./UiTextField.vue";

/**
 * "Add a passkey": an optional name field (so the list can tell devices apart) and a button. It emits `enrol` with the
 * trimmed name and never runs the browser ceremony itself. It feature-detects `PublicKeyCredential` and its JSON helpers
 * (and a secure address and, with `rp-id`, the relying-party id): when passkeys cannot work the button is disabled and the
 * reason is written under it instead of hiding the control. `problem` overrides the detection; `env` replaces the browser
 * lookup (tests, SSR). `status` ("waiting" while the browser prompt is open, "cancelled" after a cancel or timeout; the
 * app sets it from the ceremony) writes that state under the button. Texts come from `uiShellConfigKey` (`cred*`).
 */
const props = withDefaults(
  defineProps<{ rpId?: string; withName?: boolean; busy?: boolean; label?: string | undefined; problem?: PasskeyProblem | null | undefined; env?: PasskeyEnvironment | undefined; status?: PasskeyStatus | null | undefined }>(),
  { rpId: "", withName: true, busy: false, label: undefined, problem: undefined, env: undefined, status: null },
);
const emit = defineEmits<{ enrol: [name: string] }>();
const text = useShellText();
const uid = useId();
const name = ref("");

const found = computed(() => (props.problem !== undefined ? props.problem : passkeyProblem(props.rpId, props.env)));
const reason = computed(() => (found.value === null ? "" : passkeyProblemText(found.value, text, props.rpId)));
const ready = computed(() => found.value === null && !props.busy && (!props.withName || name.value.trim() !== ""));

function submit(): void {
  if (!ready.value) return;
  emit("enrol", name.value.trim());
  name.value = "";
}
</script>

<template>
  <form class="ui-passkey" :aria-busy="busy" @submit.prevent="submit">
    <div class="ui-passkey__enrol">
      <UiTextField v-if="withName" v-model="name" :label="text.credName" :hint="text.credNameHint" maxlength="64" icon="none" required :disabled="found !== null" />
      <button type="submit" class="ui-btn" :disabled="!ready" :aria-describedby="found === null ? undefined : `${uid}-why`" data-testid="passkey-enrol">{{ label ?? text.credEnrol }}</button>
    </div>
    <p v-if="found !== null" :id="`${uid}-why`" class="ui-passkey__reason" v-said role="status" aria-live="off" data-testid="passkey-unsupported">{{ reason }}</p>
    <p v-else-if="status" class="ui-passkey__reason" v-said role="status" aria-live="off" :data-testid="`passkey-${status}`">{{ status === "waiting" ? text.credWaiting : text.credCancelled }}</p>
  </form>
</template>
