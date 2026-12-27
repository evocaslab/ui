<script setup lang="ts">
import { provide, ref } from "vue";

import { UiSecurityPanel, uiShellConfigKey } from "@evocaslab/ui";

// The page has a second panel, and two regions must not share a name.
provide(uiShellConfigKey, {
  text: {
    secPanel: "Security of the old account",
    credList: "Passkeys of the old account",
    secFactorsTitle: "Sign-in ways of the old account",
    secSessionsTitle: "Devices of the old account",
    secRecoveryTitle: "Recovery codes of the old account",
  },
});

const reason = ref("The server did not answer.");
</script>

<template>
  <!-- A failed call is an alert above the cards; devices that could not be loaded get "Try again". -->
  <div data-demo-state="security-error">
    <UiSecurityPanel
      error="The change was not saved."
      :sessions-error="reason"
      @retry-sessions="reason = 'The server still does not answer.'"
    />
  </div>
</template>
