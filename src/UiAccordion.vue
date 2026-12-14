<script setup lang="ts">
import { provide } from "vue";

import { accordionKey } from "./accordion";

/**
 * Exclusive accordion (the org's `collapsibles` practice, "One or many"): at most one `UiCollapsible` with a `name` is open.
 * `v-model` is the open name or `null`. Independent sections do not use it.
 */
const openName = defineModel<string | null>({ default: null });
provide(accordionKey, {
  openName,
  open: (name) => {
    openName.value = name;
  },
});
</script>

<template>
  <div class="ui-accordion"><slot /></div>
</template>
