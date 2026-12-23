<script setup lang="ts">
import { ref } from "vue";
import { UiSecurityPanel } from "@evocaslab/ui";
import type { UiCredential, UiMethod, UiSession } from "@evocaslab/ui";

// The app owns the data and the calls: the panel only shows and emits.
const keys = ref<UiCredential[]>([{ id: "a", label: "Work laptop", created: "2026-10-01T10:00:00Z", lastUsed: "2026-11-01T10:00:00Z" }]);
// `created: true` = set up, date unknown (the row says "Set up" with no date).
const totp = ref<UiMethod>({ id: "totp", label: "Authenticator app", created: true });
const sessions = ref<UiSession[]>([
  { id: "s1", label: "Firefox on Linux", detail: "Kyiv, Ukraine", lastActive: new Date(), current: true },
  { id: "s2", label: "Phone", detail: "Warsaw, Poland", lastActive: "2026-11-30T08:00:00Z" },
]);
const codes = ref<string[]>([]);

function rename(id: string, label: string): void {
  const key = keys.value.find((candidate) => candidate.id === id);
  if (key !== undefined) key.label = label;
}
function addPasskey(name: string): void {
  keys.value.push({ id: name, label: name, created: new Date().toISOString() });
}
function generate(): void {
  codes.value = ["4f8k-29xa", "m3p1-77qz", "c9d2-0wte", "h6ny-b41r"];
}
</script>

<template>
  <UiSecurityPanel
    :credentials="keys"
    :methods="[totp]"
    :sessions="sessions"
    add-passkey
    :recovery-codes="codes"
    :recovery-codes-left="codes.length === 0 ? 8 : codes.length"
    deadline="2026-12-31T00:00:00Z"
    @revoke-others="sessions = sessions.filter((session) => session.current === true)"
    @rename="rename"
    @remove="(id) => (keys = keys.filter((key) => key.id !== id))"
    @setup-method="totp = { ...totp, created: new Date() }"
    @remove-method="totp = { ...totp, created: null }"
    @revoke-session="(id) => (sessions = sessions.filter((session) => session.id !== id))"
    @generate-codes="generate"
    @enrol-passkey="addPasskey"
  />
</template>
