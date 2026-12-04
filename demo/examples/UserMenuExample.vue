<script setup lang="ts">
import { ref } from "vue";

import { UiUserMenu } from "@evocaslab/ui";
import type { ThemePreference } from "@evocaslab/ui";

// The signed-in account from the demo's data: Alex Example, alex@example.com, no photo.
import { demoData } from "../data";

const account = demoData.account;
const theme = ref<ThemePreference>("system");
const locale = ref("en");
const locales = [
  { code: "en", label: "English" },
  { code: "de", label: "Deutsch" },
];
const update = ref(true);
const log = ref("Nothing happened.");
</script>

<template>
  <label><input v-model="update" type="checkbox" /> update available</label>
  <div style="display: flex; justify-content: flex-end; align-items: flex-start; min-height: 28rem">
    <UiUserMenu
      v-model:theme="theme"
      v-model:locale="locale"
      :name="account.name"
      :email="account.email"
      :avatar-url="account.avatarUrl"
      :locales="locales"
      :page="{ version: '1.2.0', build: 'a1b2c3' }"
      :server="{ version: update ? '1.3.0' : '1.2.0', build: 'd4e5f6' }"
      :access="{ groups: ['Editors', 'Reviewers'], permissions: ['orders.read', 'orders.write', 'users.read'] }"
      shortcuts
      about
      report
      :update-available="update"
      update-version="1.3.0"
      @shortcuts="log = 'shortcuts help'"
      @about="log = 'about'"
      @report="log = 'report a problem'"
      @reload="log = 'reload requested'"
      @sign-out="log = 'signed out'"
    >
      <template #account><a href="#account">Account settings</a></template>
      <template #footer><small>Signed in with a demo account.</small></template>
    </UiUserMenu>
  </div>
  <p>{{ theme }} · {{ locale }} · {{ log }}</p>
</template>
