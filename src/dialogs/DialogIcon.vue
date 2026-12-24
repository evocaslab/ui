<script setup lang="ts">
import { computed } from "vue";

import { isSvgPath } from "./dialogText";

/**
 * Internal helper: renders a 24×24 SVG path directly inside `v-icon` (no icon font or mapping needed),
 * or delegates any non-path string (e.g. a consumer's `mdi-*` override) to `v-icon`.
 */
const props = defineProps<{
  icon: string;
  color?: string | undefined;
  size?: string | number | undefined;
}>();

// An unset prop is left out, not passed as `undefined`: VIcon's types refuse that.
const bound = computed(() => ({
  ...(isSvgPath(props.icon) ? {} : { icon: props.icon }),
  ...(props.color === undefined ? {} : { color: props.color }),
  ...(props.size === undefined ? {} : { size: props.size }),
}));
</script>

<template>
  <v-icon v-bind="bound" aria-hidden="true">
    <svg v-if="isSvgPath(icon)" class="v-icon__svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path :d="icon" />
    </svg>
  </v-icon>
</template>
