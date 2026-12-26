<script setup lang="ts">
import { UiRowActions } from "@evocaslab/ui";
import type { RowActionItem } from "@evocaslab/ui";

const actions: RowActionItem[] = [
  { key: "open", label: "Open the invoice" },
  { key: "send", label: "Send again", disabled: true },
];
const risky: RowActionItem[] = [{ key: "delete", label: "Delete the invoice", destructive: true }];
const saving: RowActionItem[] = [{ key: "archive", label: "Archive the receipt" }];
</script>

<template>
  <!-- One action that does not apply to this row stays in place, switched off -->
  <div data-demo-state="row-action-disabled">
    <UiRowActions :actions="actions" menu-label="Invoice actions" />
  </div>
  <!-- A destructive action is in the danger colour; its `run` is where the page asks first -->
  <div data-demo-state="row-action-destructive">
    <UiRowActions :actions="risky" menu-label="Delete actions" />
  </div>
  <!-- While the row is being saved, `busy` switches every action off -->
  <div data-demo-state="row-actions-busy">
    <UiRowActions :actions="saving" menu-label="Receipt actions" busy />
  </div>
</template>
