<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";

/**
 * Renders its slot (and so starts the slot's requests) only when the section is about to scroll into view. Until then it
 * holds `height` px so the page does not jump. Without `IntersectionObserver` (old browsers, tests) it renders at once.
 */
const props = withDefaults(defineProps<{ height?: number; margin?: number }>(), { height: 320, margin: 300 });
const shown = ref(typeof IntersectionObserver === "undefined");
const holder = ref<HTMLElement | null>(null);
let observer: IntersectionObserver | null = null;

onMounted(() => {
  if (shown.value || holder.value === null) return;
  observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        shown.value = true;
        observer?.disconnect();
      }
    },
    { rootMargin: `${String(props.margin)}px 0px` },
  );
  observer.observe(holder.value);
});
onBeforeUnmount(() => {
  observer?.disconnect();
});
</script>

<template>
  <slot v-if="shown" />
  <div v-else ref="holder" class="ui-lazy" :style="{ minHeight: `${String(height)}px` }" aria-hidden="true" />
</template>
