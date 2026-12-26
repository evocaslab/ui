<script setup lang="ts">
import { UiPinToggle } from "@evocaslab/ui";
</script>

<template>
  <!-- No room for another pin: the button stays focusable and its tooltip says why -->
  <p data-demo-state="pin-full">
    Invoices: overdue
    <UiPinToggle label="Pin Invoices: overdue" :pinned="false" full full-text="You can keep up to 4 pins" />
  </p>
</template>
