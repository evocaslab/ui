<script setup lang="ts">
import { ref, watch } from "vue";

/**
 * Screen readers read the title on a full page load, not on a client-side route change: after each navigation
 * (a new `path`; filters in the query string are not one) this live region says the new page's `title`, once it is
 * not empty (the page has named itself and loaded what its title names). The first load is left to the browser.
 * Router-agnostic: pass `route.path` and the formatted title; the title is translated by the app.
 */
const props = defineProps<{ path: string; title: string }>();
const message = ref("");
let pending = false;
let firstPath: string | undefined;

watch(
  () => props.path,
  (path) => {
    if (firstPath === undefined) {
      firstPath = path;
      return;
    }
    pending = true;
    message.value = "";
  },
  { immediate: true },
);

watch(
  () => [props.path, props.title] as const,
  () => {
    if (!pending || props.title === "") return;
    pending = false;
    message.value = props.title;
  },
  { flush: "post" },
);
</script>

<template>
  <p class="ui-route-announcer" aria-live="polite" aria-atomic="true" role="status" data-testid="route-announcer">
    {{ message }}
  </p>
</template>

<style scoped>
.ui-route-announcer {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>
