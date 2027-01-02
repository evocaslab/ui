<script setup lang="ts">
import { provideUiText, UiSecurityPanel } from "@evocaslab/ui";

// The page has other panels, and two regions must not share a name.
provideUiText({
  shell: {
    secPanel: "Security of the new account",
    secFactorsTitle: "Sign-in ways of the new account",
    secSessionsTitle: "Devices of the new account",
    secRecoveryTitle: "Recovery codes of the new account",
  },
});

const sessions = [{ id: "t", label: "Tablet", lastActive: "2026-10-30T08:00:00Z" }];
</script>

<template>
  <!-- `must-enrol`: the session is limited until a second factor exists. `busy`: a call runs, the buttons are off -->
  <div data-demo-state="security-must-enrol">
    <div data-demo-state="security-busy">
      <UiSecurityPanel must-enrol busy :sessions="sessions" />
    </div>
  </div>
</template>
