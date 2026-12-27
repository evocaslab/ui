<script setup lang="ts">
import { UiChangePasswordForm } from "@evocaslab/ui";

// Stands in for the app's request: the current password "wrong" is refused.
async function change({ current }: { current: string; password: string }): Promise<void> {
  if (current === "wrong") throw new Error("The current password is not right.");
}
const errorText = (error: unknown): string => (error instanceof Error ? error.message : "Not saved.");
</script>

<template>
  <p data-demo-state="password-refused">Enter "wrong" as the current password to see the app's refusal.</p>
  <UiChangePasswordForm style="max-width: 32rem" :change="change" :error-text="errorText" username="ann@example.org" meter />
</template>
