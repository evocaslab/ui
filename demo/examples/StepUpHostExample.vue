<script setup lang="ts">
import { ref } from "vue";

import { createStepUp, UiStepUpHost } from "@evocaslab/ui";

// One for the whole app: the request layer calls `stepUp.request()` when the server asks for a fresh proof.
const stepUp = createStepUp(() => Promise.resolve(["totp", "password"]));
const out = ref("");

async function change(): Promise<void> {
  out.value = (await stepUp.request()) ? "Proven: the change goes on." : "Not proven.";
}

const prove = {
  password: () => Promise.resolve(),
  totp: (code: string) => (code === "000000" ? Promise.reject(new Error("Wrong code.")) : Promise.resolve()),
};
const errorText = (error: unknown): string => (error instanceof Error ? error.message : "Something went wrong.");
</script>

<template>
  <button type="button" class="ui-btn" @click="change">Make a sensitive change</button>
  <p role="status">{{ out }}</p>
  <UiStepUpHost :step-up="stepUp" :prove="prove" :error-text="errorText" />
</template>
