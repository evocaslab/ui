<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";

// Demo scaffolding, not part of the library: shows what a screen reader would hear from a visually hidden region.
const host = ref<HTMLElement>();
const heard = ref("");
let observer: MutationObserver | undefined;

onMounted(() => {
  const el = host.value;
  if (!el) return;
  const read = (): void => {
    heard.value = el.textContent.trim();
  };
  read();
  observer = new MutationObserver(read);
  observer.observe(el, { childList: true, characterData: true, subtree: true });
});
onBeforeUnmount(() => observer?.disconnect());
</script>

<template>
  <div>
    <div ref="host"><slot /></div>
    <p class="readout">Screen reader hears: <q>{{ heard }}</q></p>
  </div>
</template>

<style scoped>
.readout {
  padding: 8px 12px;
  border: 1px dashed currentColor;
}
</style>
