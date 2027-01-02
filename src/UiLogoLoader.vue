<script setup lang="ts">
import { onMounted, ref } from "vue";

import { usePartsText } from "./partsText";
import "./logoLoader.css";

/**
 * An animated loader around the app's own logo: put the SVG (or any image) in the default slot. It pulses and turns
 * a faint ring; with `prefers-reduced-motion` it stays still and only the label tells. `label` is announced
 * (role=status): the region is inserted empty and the label is filled in right after mount, because a screen reader
 * may skip a live region inserted together with its text (a loader is usually mounted by a `v-if`); `size` is the logo
 * box in CSS length.
 */
withDefaults(defineProps<{ label?: string | undefined; size?: string }>(), { label: undefined, size: "4rem" });
const text = usePartsText();
const filled = ref(false);
onMounted(() => {
  filled.value = true;
});
</script>

<template>
  <div class="ui-logo-loader" role="status" :style="{ '--ui-logo-size': size }">
    <span class="ui-logo-loader__ring" aria-hidden="true" />
    <span class="ui-logo-loader__logo" aria-hidden="true"><slot /></span>
    <span class="ui-logo-loader__label">{{ filled ? (label ?? text.loading) : "" }}</span>
  </div>
</template>
