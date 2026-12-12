<script setup lang="ts" generic="S">
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from "vue";

import type { PasskeyEnvironment } from "../credentials/credentials";
import type { PasskeyCredentialJSON } from "../credentials/webauthn";
import { useShellText } from "../shell/shellText";
import UiPasskeyEnrol from "../UiPasskeyEnrol.vue";
import UiTotpEnrol from "../UiTotpEnrol.vue";
import type { EnrolKind, SignInApi, SignInDone, TotpStart } from "./types";

const props = defineProps<{
  api: SignInApi<S>;
  errorText: (error: unknown) => string;
  pending: string;
  kinds: readonly EnrolKind[];
  rpId: string;
  env: PasskeyEnvironment | undefined;
}>();
const emit = defineEmits<{ signedIn: [done: SignInDone<S>]; restart: []; failed: [error: unknown] }>();

const text = useShellText();
const offered = computed(() => props.kinds.filter((kind) => props.api.enrol?.[kind === "totp" ? "totp" : "passkey"] !== undefined));
const choice = ref<EnrolKind>();
const heading = useTemplateRef<HTMLElement>("heading");
const LABELS = { totp: "enrolTotp", passkey: "enrolPasskey", securityKey: "enrolSecurityKey" } as const;

// A new part of the card appears without a page change: move the focus to its heading.
const focusHeading = async (): Promise<void> => {
  await nextTick();
  heading.value?.focus();
};
watch(choice, focusHeading);
onMounted(focusHeading);

async function start(): Promise<TotpStart> {
  const way = props.api.enrol?.totp;
  if (!way) throw new Error("No authenticator enrolment.");
  return way.start(props.pending);
}

async function confirm(code: string): Promise<void> {
  const way = props.api.enrol?.totp;
  if (way) emit("signedIn", await way.confirm(props.pending, code));
}

async function options(): Promise<PublicKeyCredentialCreationOptionsJSON> {
  const way = props.api.enrol?.passkey;
  if (!way || choice.value === undefined || choice.value === "totp") throw new Error("No passkey enrolment.");
  return way.options(props.pending, choice.value);
}

async function register(name: string, credential: PasskeyCredentialJSON): Promise<void> {
  const way = props.api.enrol?.passkey;
  if (way && choice.value !== undefined && choice.value !== "totp") emit("signedIn", await way.register(props.pending, choice.value, { name, credential }));
}
</script>

<template>
  <v-card class="mx-auto" max-width="460">
    <v-card-text>
      <h1 ref="heading" tabindex="-1" class="ui-signin__heading">{{ text.enrolTitle }}</h1>
      <template v-if="choice === undefined">
        <p class="ui-signin__note">{{ text.enrolIntro }}</p>
        <div class="ui-signin__choices">
          <v-btn v-for="kind in offered" :key="kind" variant="outlined" :data-testid="`enrol-${kind}`" @click="choice = kind">{{ text[LABELS[kind]] }}</v-btn>
        </div>
      </template>
      <template v-else>
        <UiTotpEnrol v-if="choice === 'totp'" :start="start" :confirm="confirm" :error-text="errorText" @failed="(error) => emit('failed', error)" />
        <UiPasskeyEnrol v-else :key="choice" :label="text[LABELS[choice]]" :options="options" :register="register" :error-text="errorText" :rp-id="rpId" :env="env" @failed="(error) => emit('failed', error)" />
        <v-btn class="ui-signin__more" variant="text" data-testid="enrol-back" @click="choice = undefined">{{ text.enrolBack }}</v-btn>
      </template>
    </v-card-text>
    <v-card-actions>
      <v-btn variant="text" data-testid="sign-in-restart" @click="emit('restart')">{{ text.signInStartAgain }}</v-btn>
    </v-card-actions>
  </v-card>
</template>
