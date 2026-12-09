<script setup lang="ts">
import { computed, ref } from "vue";

import { UiPasswordField, UiTextField } from "@evocaslab/ui";

const username = ref("");
const email = ref("alex@example");
const phone = ref("");
const code = ref("");
const query = ref("");
const password = ref("");
const created = ref("");
const submitted = ref("Nothing submitted.");
const emailError = computed(() => (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.value) ? undefined : "Enter an address like name@example.com."));
const createdErrors = computed(() => [...(created.value.length < 12 ? ["Use at least 12 characters."] : []), ...(/\d/.test(created.value) ? [] : ["Use a digit."])]);
</script>

<template>
  <form style="display: grid; gap: 1rem; max-width: 28rem" @submit.prevent="submitted = `Submitted ${password.length} characters; the password is masked again.`">
    <UiTextField v-model="username" label="User name" kind="username" name="username" required />
    <div data-demo-state="field-error">
      <UiTextField v-model="email" label="E-mail" kind="email" name="email" hint="We send the receipt here." :error="emailError" />
    </div>
    <div data-demo-state="field-disabled">
      <UiTextField model-value="Locked by an admin" label="Organisation (disabled)" name="org" hint="Ask an admin to change it." disabled />
    </div>
    <UiPasswordField v-model="password" label="Password" name="password" />
    <UiPasswordField v-model="created" label="New password" name="new-password" autocomplete="new-password" hint="At least 12 characters." :errors="created.length > 0 ? createdErrors : undefined" />
    <UiTextField v-model="phone" label="Phone" kind="tel" name="phone" />
    <UiTextField v-model="code" label="Code from the message" kind="code" name="code" maxlength="6" />
    <UiTextField v-model="query" label="Search" kind="search" placeholder="Type to filter" />
    <UiTextField v-model="username" label="Name without an icon" icon="none" />
    <UiTextField v-model="phone" label="Filled variant (Material look)" variant="filled" name="filled" />
    <UiPasswordField v-model="password" label="Filled password" variant="filled" name="filled-password" />
    <UiTextField v-model="code" label="Filled with an error" kind="code" variant="filled" name="filled-code" hint="Six digits." :error="code.length === 6 ? undefined : 'Enter the 6-digit code.'" />
    <div class="ui-field-row" data-demo-state="field-button-row">
      <UiTextField v-model="query" label="Invite by e-mail" kind="email" name="invite" />
      <button type="button" class="ui-btn">Send</button>
    </div>
    <div class="ui-field-row" data-demo-state="field-button-row-filled">
      <UiTextField v-model="query" label="Invite by e-mail (filled)" kind="email" variant="filled" name="invite-filled" />
      <button type="button" class="ui-btn">Send</button>
    </div>
    <button type="submit" class="ui-btn">Submit</button>
    <p role="status">{{ submitted }}</p>
  </form>
</template>
