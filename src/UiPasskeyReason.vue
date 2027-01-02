<script setup lang="ts">
import { computed, useId } from "vue";

import "./shell/shell.css";
import "./credentials/credentials.css";
import { vSaid } from "./shell/announce";
import { passkeyProblem, passkeyProblemText } from "./credentials/credentials";
import type { PasskeyEnvironment, PasskeyProblem, PasskeyStatus } from "./credentials/credentials";
import { useShellText } from "./shell/shellText";

/**
 * The passkey reason line alone, for an app that keeps its own control (a submit button in a `UiAuthCard` form, a
 * Vuetify button): the default slot gets `{ blocked, describedBy }`, so the app disables its control and points
 * `aria-describedby` at the line that says why passkeys cannot work (same detection and texts as
 * `UiPasskeySignInButton`). `status` writes "waiting" or "cancelled" in the same place. The component adds no button
 * and no handler, so Enter in the parent form still submits it.
 */
const props = withDefaults(
  defineProps<{ rpId?: string; problem?: PasskeyProblem | null | undefined; env?: PasskeyEnvironment | undefined; status?: PasskeyStatus | null | undefined }>(),
  { rpId: "", problem: undefined, env: undefined, status: null },
);
defineSlots<{ default?: (props: { blocked: boolean; describedBy: string | undefined }) => unknown }>();
const text = useShellText();
const uid = useId();
const found = computed(() => (props.problem !== undefined ? props.problem : passkeyProblem(props.rpId, props.env)));
const reason = computed(() => (found.value === null ? "" : passkeyProblemText(found.value, text, props.rpId)));
const describedBy = computed(() => (found.value === null ? undefined : `${uid}-why`));
</script>

<template>
  <div class="ui-passkey">
    <slot :blocked="found !== null" :described-by="describedBy" />
    <p v-if="found !== null" :id="`${uid}-why`" class="ui-passkey__reason" v-said role="status" aria-live="off" data-testid="passkey-unsupported">{{ reason }}</p>
    <p v-else-if="status" class="ui-passkey__reason" v-said role="status" aria-live="off" :data-testid="`passkey-${status}`">{{ status === "waiting" ? text.credWaiting : text.credCancelled }}</p>
  </div>
</template>
