<script setup lang="ts">
import { UiColorField } from "@evocaslab/ui";

const palette = [{ color: "#3D5A80", name: "Slate blue" }];
</script>

<template>
  <div data-demo-state="color-disabled">
    <UiColorField model-value="#3D5A80" :palette="palette" label="Colour, disabled" disabled />
  </div>
  <div data-demo-state="color-readonly" style="margin-top: 1rem">
    <UiColorField model-value="#3D5A80" :palette="palette" label="Colour, read only" readonly />
  </div>
</template>
