<script setup lang="ts">
import { UiRowActions } from "@evocaslab/ui";
import type { RowActionItem } from "@evocaslab/ui";

const actions: RowActionItem[] = [
  { key: "open", label: "Open the invoice" },
  { key: "send", label: "Send again", disabled: true, tooltip: "No e-mail address" },
];
</script>

<template>
  <!-- One action that does not apply to this row stays in place, switched off -->
  <div data-demo-state="row-action-disabled">
    <UiRowActions :actions="actions" menu-label="Invoice actions" />
  </div>
</template>
