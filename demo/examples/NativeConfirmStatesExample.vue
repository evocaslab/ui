<script setup lang="ts">
import { onBeforeUnmount, ref } from "vue";

import { UiNativeConfirmDialog } from "@evocaslab/ui";

const open = ref(false);
const busy = ref(false);
const error = ref("");
let timer: ReturnType<typeof setTimeout> | undefined;

function show(): void {
  error.value = "";
  open.value = true;
}
function remove(): void {
  busy.value = true;
  error.value = "";
  // Pretend the server takes a moment and then refuses: the app keeps the dialog open and says why.
  timer = setTimeout(() => {
    busy.value = false;
    error.value = "A backup job still uses this template.";
  }, 2000);
}
onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
  <!-- Delete: the dialog is busy (no closing), then shows why it was refused -->
  <div data-demo-state="confirm-native-busy">
    <div data-demo-state="confirm-native-error">
      <button type="button" @click="show">Native: a delete that is refused</button>
    </div>
  </div>
  <UiNativeConfirmDialog
    v-model="open"
    title="Delete the backup template?"
    target="Nightly copy"
    confirm-label="Delete"
    destructive
    :close-on-confirm="false"
    :busy="busy"
    :error="error"
    @confirm="remove"
  />
</template>
