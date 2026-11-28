<script setup lang="ts">
import { ref } from "vue";

import { UiServerOlderNotice, UiTotpSetup } from "@evocaslab/ui";

const qr = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#fff"/><rect x="1" y="1" width="3" height="3"/><rect x="6" y="1" width="3" height="3"/><rect x="1" y="6" width="3" height="3"/></svg>';
const code = ref("");
const done = ref("");
</script>

<template>
  <UiServerOlderNotice :server-revision="2" :page-revision="3" />
  <UiTotpSetup v-model:code="code" :qr-svg="qr" secret="JBSWY3DPEHPK3PXP" @submit="done = `Confirmed ${code}.`" />
  <p role="status">{{ done }}</p>
</template>
