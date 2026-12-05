<script setup lang="ts">
import { reactive, ref } from "vue";
import { UiAboutDialog, UiAboutPanel,UiAuthCard, UiDetailsDialog, UiFormDialog, UiPasswordField, useUnsavedGuard } from "@evocaslab/ui";
import type { DetailSection } from "@evocaslab/ui";

const editing = ref(false);
const form = reactive({ name: "Ada", email: "ada@example.com" });
const guard = useUnsavedGuard(editing, () => form);
const busy = ref(false);
const error = ref("");
const password = ref("");

function save(): void {
  busy.value = true;
  // Pretend to call the server, then close: a saved dialog never asks.
  setTimeout(() => {
    busy.value = false;
    editing.value = false;
  }, 300);
}

const details = ref(false);
const sections: DetailSection[] = [
  { key: "main", title: "Profile", icon: "mdi-account-outline", rows: [
    { label: "Name", value: form.name },
    { label: "Site", value: "example.com", href: "https://example.com" },
    { label: "Roles", chips: ["Editor", "Reviewer"] },
    { label: "Phone" },
  ] },
];

const about = ref(false);
const signedIn = ref("");
</script>

<template>
  <button type="button" @click="editing = true">Edit (form dialog)</button>
  <button type="button" @click="details = true">Details</button>
  <button type="button" @click="about = true">About</button>

  <UiFormDialog v-model="editing" name="demo-form" title="Edit profile" subtitle="Ada Lovelace" submit-label="Save" :busy="busy" :error="error" :guard="guard" @submit="save">
    <v-text-field v-model="form.name" label="Name" :rules="[(v: string) => v !== '' || 'Required']" />
    <v-text-field v-model="form.email" label="Email" type="email" />
  </UiFormDialog>

  <UiDetailsDialog v-model="details" title="Ada Lovelace" subtitle="Profile" :sections="sections">
    <template #actions><v-btn variant="text">Edit</v-btn></template>
  </UiDetailsDialog>

  <UiAboutDialog
    v-model="about"
    :brand="{ name: 'My app', tagline: 'Plain and quick', mission: 'Make the daily work lighter.' }"
    detail="full"
    :rows="[{ label: 'Environment', value: 'staging' }]"
    :page="{ version: '1.4.0', build: 'a1b2c3', date: '2026-11-02' }"
    :server="{ version: '1.4.0', build: 'a1b2c3' }"
  >
    <p>Licensed under MIT.</p>
  </UiAboutDialog>

  <!-- The same content without a dialog, for an /about page. -->
  <UiAboutPanel :brand="{ name: 'My app', tagline: 'Plain and quick' }" :page="{ version: '1.4.0', build: 'a1b2c3' }" />

  <UiAuthCard title="Sign in" icon="mdi-lock-outline" submit-label="Sign in" @submit="signedIn = 'Signed in.'">
    <template #brand><strong>My app</strong></template>
    <v-text-field label="Email" type="email" autocomplete="username" />
    <UiPasswordField v-model="password" label="Password" autocomplete="current-password" />
    <template #actions><a href="#reset">Forgot password?</a></template>
  </UiAuthCard>
  <p aria-live="polite">{{ signedIn }}</p>
</template>
