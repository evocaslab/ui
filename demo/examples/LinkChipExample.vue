<script setup lang="ts">
import { UiLinkChip, brandIcons } from "@evocaslab/ui";

const brandNames = Object.values(brandIcons)
  .map((icon) => icon.title)
  .join(", ");
</script>

<template>
  <p style="display: flex; flex-wrap: wrap; gap: 0.5rem">
    <UiLinkChip href="https://github.com/evocaslab/ui" label="Source" brand="github" />
    <UiLinkChip href="https://t.me/example_channel_with_a_very_long_name_for_a_narrow_phone_screen" brand="telegram" />
    <UiLinkChip href="mailto:hello@example.com" label="Write to us" />
  </p>
  <p>Brand icons shipped: {{ brandNames }}.</p>
</template>
