<script setup lang="ts">
import { computed, ref, watch } from "vue";

import "./shell/shell.css";

/**
 * A round avatar: an image, or the initials on `color` when there is no image or it fails to load. It is one image to
 * assistive technology, named by `label` (and `badgeLabel` when there is a badge); the picture itself is decorative.
 * `badge` is an SVG path (24x24 viewBox) drawn in a small disc at the bottom end, for example the provider. Initials are
 * white: pick a `color` that has a contrast of at least 4.5:1 with white. `size` is in px.
 */
const props = withDefaults(defineProps<{ label: string; initials: string; color: string; iconUrl?: string | null | undefined; badge?: string | undefined; badgeLabel?: string | undefined; size?: number }>(), { size: 40 });
const broken = ref(false);
watch(
  () => props.iconUrl,
  () => {
    broken.value = false;
  },
);
const name = computed(() => (props.badge !== undefined && props.badgeLabel !== undefined ? `${props.label}, ${props.badgeLabel}` : props.label));
const showImage = computed(() => props.iconUrl !== undefined && props.iconUrl !== null && props.iconUrl !== "" && !broken.value);
</script>

<template>
  <span class="ui-avatar" role="img" :aria-label="name" :style="{ '--ui-avatar-size': `${size}px`, '--ui-avatar-color': color }">
    <img v-if="showImage" class="ui-avatar__img" referrerpolicy="no-referrer" :src="iconUrl ?? undefined" alt="" @error="broken = true" />
    <span v-else class="ui-avatar__initials" aria-hidden="true">{{ initials }}</span>
    <svg v-if="badge" class="ui-avatar__badge" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="badge" /></svg>
  </span>
</template>
