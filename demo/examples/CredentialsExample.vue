<script setup lang="ts">
import { ref } from "vue";
import { UiCredentialList, UiPasskeyEnrolButton, UiPasskeyReason, UiPasskeySignInButton, UiReadinessNotice, UiStepUpDialog } from "@evocaslab/ui";
import type { UiCredential, UiMethod } from "@evocaslab/ui";

// The app owns the data and the calls: the components only show and emit.
const keys = ref<UiCredential[]>([
  { id: "a", label: "Work laptop", created: "2026-10-01T10:00:00Z", lastUsed: "2026-11-01T10:00:00Z" },
]);
const totp = ref<UiMethod>({ id: "totp", label: "Authenticator app", created: null });
const hasPassword = ref(false);
const stepUp = ref(false);
const pending = ref<(() => void) | null>(null);
let next = 1;

function ask(action: () => void): void {
  pending.value = action;
  stepUp.value = true;
}
function proved(): void {
  stepUp.value = false;
  pending.value?.();
  pending.value = null;
}
function enrol(name: string): void {
  ask(() => keys.value.push({ id: `n${next++}`, label: name, created: new Date(), lastUsed: null }));
}
function rename(id: string, label: string): void {
  const key = keys.value.find((candidate) => candidate.id === id);
  if (key !== undefined) key.label = label;
}
function setupTotp(): void {
  ask(() => {
    totp.value = { ...totp.value, created: new Date() };
  });
}
function removeTotp(): void {
  ask(() => {
    totp.value = { ...totp.value, created: null };
  });
}
function remove(id: string): void {
  ask(() => {
    keys.value = keys.value.filter((candidate) => candidate.id !== id);
  });
}
</script>

<template>
  <UiReadinessNotice :reasons="['The public address is not set, so passkeys cannot be bound to it.']" />
  <p><label><input v-model="hasPassword" type="checkbox" /> This account also has a password</label></p>
  <UiCredentialList :credentials="keys" :methods="[totp]" :other-methods="hasPassword ? 1 : 0" @rename="rename" @remove="remove" @setup-method="setupTotp" @remove-method="removeTotp" />
  <div style="display: grid; justify-items: start; gap: 0.75rem; margin-block-start: 0.75rem">
    <UiPasskeyEnrolButton @enrol="enrol" />
    <UiPasskeySignInButton />
    <!-- The app's own submit button in its own form: Enter submits, the reason line says why the key step is off. -->
    <form @submit.prevent>
      <UiPasskeyReason v-slot="{ blocked, describedBy }">
        <button type="submit" class="ui-btn" :disabled="blocked" :aria-describedby="describedBy">Continue with a passkey</button>
      </UiPasskeyReason>
    </form>
  </div>
  <UiStepUpDialog v-model="stepUp" :methods="['password', 'totp', 'passkey']" @password="proved" @totp="proved" @passkey="proved" />
</template>
