<script setup lang="ts">
import { isIconPath } from "./navDefinition";

/** The default icon of a menu entry or group: draws an SVG path, and nothing for a key or no icon. */
defineProps<{ icon?: string | undefined }>();
</script>

<template>
  <svg v-if="isIconPath(icon)" class="ui-nav__icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path :d="icon" fill="currentColor" /></svg>
</template>
