<script setup lang="ts">
import { provide } from "vue";

import { uiBrandKitKey } from "@evocaslab/ui";
import type { UiBrandKit } from "@evocaslab/ui";

// What an app does once in main.ts, here for one box of the page: give it a new `key` to change the kit.
const props = defineProps<{ kit: UiBrandKit }>();
provide(uiBrandKitKey, props.kit);
</script>

<template>
  <slot />
</template>
