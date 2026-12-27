<script setup lang="ts">
import { provide } from "vue";

import { UiCredentialList, uiShellConfigKey } from "@evocaslab/ui";
import type { UiCredential } from "@evocaslab/ui";

// The page has a second list, and two regions must not share a name.
provide(uiShellConfigKey, { text: { credList: "Passkeys of the old account" } });

const keys: UiCredential[] = [{ id: "a", label: "Old laptop", created: "2026-10-01T10:00:00Z", lastUsed: null }];
</script>

<template>
  <!-- A call that failed: the list stays and the reason is an alert -->
  <div data-demo-state="credentials-error">
    <UiCredentialList :credentials="keys" :other-methods="1" error="The passkey could not be removed." />
  </div>
</template>
