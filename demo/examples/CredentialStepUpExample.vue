<script setup lang="ts">
import { ref } from "vue";

import { UiStepUpDialog } from "@evocaslab/ui";

const open = ref(false);
const error = ref<string>();
const said = ref("");

function show(): void {
  error.value = undefined;
  said.value = "";
  open.value = true;
}
// The app proves the code on its server; here the code 000000 is refused and any other is accepted.
function prove(code: string): void {
  if (code === "000000") {
    error.value = "Wrong code.";
    return;
  }
  open.value = false;
  said.value = "Proved.";
}
</script>

<template>
  <!-- A refused proof: the dialog stays open and `error` says why -->
  <div data-demo-state="step-up-error">
    <button type="button" class="ui-btn" @click="show">A change that needs a code</button>
    <p role="status">{{ said || "Enter 000000 to see a refused code." }}</p>
  </div>
  <UiStepUpDialog v-model="open" name="demo-step-up-refused" title="Confirm the export" :methods="['totp']" :error="error" @totp="prove" />
</template>
