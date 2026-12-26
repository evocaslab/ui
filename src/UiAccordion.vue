<script setup lang="ts">
import { provide } from "vue";

import "./collapsible.css";
import { accordionKey } from "./accordion";

/**
 * Exclusive accordion (the org's `collapsibles` practice, "One or many"): at most one `UiCollapsible` with a `name` is open.
 * `v-model` is the open name or `null`. Sections that open independently go in
 * `UiCollapsibleGroup`, which looks the same.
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
  <div class="ui-accordion ui-collapsible-group"><slot /></div>
</template>
