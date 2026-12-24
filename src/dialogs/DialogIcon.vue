<script setup lang="ts">
import { isSvgPath } from "./dialogText";

/**
 * Internal helper: renders a 24×24 SVG path directly inside `v-icon` (no icon font or mapping needed),
 * or delegates any non-path string (e.g. a consumer's `mdi-*` override) to `v-icon`.
 */
defineProps<{
  icon: string;
  color?: string | undefined;
  size?: string | number | undefined;
}>();
</script>

<template>
  <v-icon :icon="isSvgPath(icon) ? undefined : icon" :color="color" :size="size" aria-hidden="true">
    <svg v-if="isSvgPath(icon)" class="v-icon__svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path :d="icon" />
    </svg>
  </v-icon>
</template>
