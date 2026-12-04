<script setup lang="ts">
import { ref } from "vue";

import { UiPageSettings, UiPasswordField, UiSelectField, UiSettingsCard, UiTextField } from "@evocaslab/ui";

// Account: automatic cards save on change and say "Saved"; the card that needs a secret has one explicit Save.
const sections = [
  { id: "profile", label: "Profile and how dates and times are shown on every page of the application", description: "Saved as you type." },
  { id: "security", label: "Security" },
];
const nickname = ref("Sam");
const unit = ref("Support");
const zone = ref("Europe/Kyiv");
const status = ref<"idle" | "saved">("idle");
const email = ref("");
const password = ref("");
const mail = ref<"idle" | "saved">("idle");
const options = [
  { value: "Europe/Kyiv", title: "Europe/Kyiv" },
  { value: "UTC", title: "UTC" },
];
</script>

<template>
  <UiPageSettings title="Account" :sections="sections" status="ready">
    <template #section-profile>
      <UiSettingsCard title="Profile" :status="status" undoable @undo="status = 'idle'">
        <UiTextField v-model="nickname" label="Nickname" @change="status = 'saved'" />
        <UiTextField v-model="unit" label="Unit" hint="Shown to your team." @change="status = 'saved'" />
      </UiSettingsCard>
      <UiSettingsCard title="Time" :status="status" undoable @undo="status = 'idle'">
        <UiSelectField v-model="zone" label="Time zone" :options="options" @update:model-value="status = 'saved'" />
      </UiSettingsCard>
    </template>
    <template #section-security>
      <UiSettingsCard title="Change email" mode="explicit" :status="mail" wide @save="mail = 'saved'">
        <UiTextField v-model="email" label="New email address" kind="newEmail" />
        <UiPasswordField v-model="password" label="Current password" autocomplete="current-password" />
      </UiSettingsCard>
    </template>
  </UiPageSettings>
</template>
