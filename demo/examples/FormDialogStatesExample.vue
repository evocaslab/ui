<script setup lang="ts">
import { onBeforeUnmount, ref } from "vue";

import { UiFormDialog } from "@evocaslab/ui";

const open = ref(false);
const busy = ref(false);
const error = ref("");
const email = ref("ada@example.com");
let timer: ReturnType<typeof setTimeout> | undefined;

function show(): void {
  error.value = "";
  open.value = true;
}
function save(): void {
  busy.value = true;
  error.value = "";
  // Pretend the server takes a moment and then refuses: the dialog stays open with the typed values.
  timer = setTimeout(() => {
    busy.value = false;
    error.value = "Another account already uses this email.";
  }, 2000);
}
onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
  <!-- Save: the dialog is busy (no closing, no second submit), then shows why it was refused -->
  <div data-demo-state="form-dialog-busy">
    <div data-demo-state="form-dialog-error">
      <button type="button" @click="show">A save that is refused</button>
    </div>
  </div>

  <UiFormDialog v-model="open" name="demo-form-refused" title="Change email" submit-label="Save" :busy="busy" :error="error" @submit="save">
    <v-text-field v-model="email" label="New email" type="email" />
  </UiFormDialog>
</template>
