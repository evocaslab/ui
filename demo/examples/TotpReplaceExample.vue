<script setup lang="ts">
import { ref } from "vue";

import { UiTotpReplaceDialog } from "@evocaslab/ui";

const qr = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#fff"/><rect x="1" y="1" width="3" height="3"/><rect x="6" y="1" width="3" height="3"/><rect x="1" y="6" width="3" height="3"/></svg>';
const open = ref(false);
const code = ref("");
const status = ref("");

function onSubmit(confirmedCode: string): void {
  open.value = false;
  status.value = `Replaced authenticator with code ${confirmedCode}.`;
}

function onCancel(): void {
  status.value = "Cancelled; existing authenticator kept.";
}
</script>

<template>
  <div class="d-flex flex-wrap align-center ga-3">
    <button type="button" class="ui-btn" @click="open = true">Replace authenticator</button>
    <span role="status">{{ status }}</span>
  </div>
  <UiTotpReplaceDialog v-model="open" v-model:code="code" :qr-svg="qr" secret="JBSWY3DPEHPK3PXP" @submit="onSubmit" @cancel="onCancel" />
</template>
