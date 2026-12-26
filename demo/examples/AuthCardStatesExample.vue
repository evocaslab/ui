<script setup lang="ts">
import { UiAuthCard } from "@evocaslab/ui";
</script>

<template>
  <!-- `error` is the app's sentence about a refused call; `valid` false keeps the primary button off -->
  <div data-demo-state="auth-refused">
    <UiAuthCard title="Sign in again" submit-label="Sign in again" error="Wrong email or password.">
      <p>The session ended.</p>
    </UiAuthCard>
  </div>
  <div data-demo-state="auth-disabled" style="margin-block-start: 1rem">
    <UiAuthCard title="Accept the invitation" submit-label="Join the team" :valid="false">
      <p>The invitation has not been checked yet.</p>
    </UiAuthCard>
  </div>
</template>
