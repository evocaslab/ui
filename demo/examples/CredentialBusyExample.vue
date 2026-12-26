<script setup lang="ts">
import { provide } from "vue";

import { UiCredentialList, uiShellConfigKey } from "@evocaslab/ui";
import type { UiCredential } from "@evocaslab/ui";

// Another list on the page: its region and buttons need their own names.
provide(uiShellConfigKey, { text: { credList: "Passkeys being changed" } });

const keys: UiCredential[] = [{ id: "b", label: "Work phone", created: "2026-10-01T10:00:00Z", lastUsed: null }];
</script>

<template>
  <!-- A call is running: the buttons are off until it ends -->
  <div data-demo-state="credentials-busy">
    <UiCredentialList :credentials="keys" :other-methods="1" busy />
  </div>
</template>
