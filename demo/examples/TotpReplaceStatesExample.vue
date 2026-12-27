<script setup lang="ts">
import { ref } from "vue";

import { UiTotpReplaceDialog } from "@evocaslab/ui";

const qr = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#fff"/><rect x="1" y="1" width="3" height="3"/><rect x="6" y="1" width="3" height="3"/><rect x="1" y="6" width="3" height="3"/></svg>';
const open = ref(false);
const code = ref("");
const error = ref<string>();

function show(): void {
  error.value = undefined;
  open.value = true;
}
// The app checks the code on its server; here 000000 is refused and any other code is accepted.
function confirm(entered: string): void {
  if (entered === "000000") error.value = "Wrong code. The old authenticator still works.";
  else open.value = false;
}
</script>

<template>
  <!-- A refused code: the dialog stays open and `error` says why (enter 000000) -->
  <div data-demo-state="totp-replace-error">
    <button type="button" class="ui-btn" @click="show">A new authenticator with a wrong code</button>
  </div>
  <UiTotpReplaceDialog v-model="open" v-model:code="code" name="demo-totp-refused" :qr-svg="qr" secret="JBSWY3DPEHPK3PXP" :error="error" @submit="confirm" />
</template>
