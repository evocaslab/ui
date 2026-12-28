<script setup lang="ts">
import { UiActionButton } from "@evocaslab/ui";
</script>

<template>
  <!-- `busy` for work the button did not start itself, such as a form's submit: spinner, and no second press. -->
  <p data-demo-state="button-busy">
    <UiActionButton icon="save" busy>Publishing</UiActionButton>
  </p>
</template>
