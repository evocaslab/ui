<script setup lang="ts">
import { computed } from "vue";
import { encodeLocation, UiPinToggle, usePins } from "@evocaslab/ui";

// The browser store keeps pins in localStorage; an app passes its own store to keep them per user on the server.
const pins = usePins(undefined, { max: 3 });
const here = encodeLocation("orders", { view: "board", q: "late" }, ["view"]);
const pinned = computed(() => pins.isPinned(here));
</script>

<template>
  <p>
    Orders: board
    <UiPinToggle
      :label="pinned ? 'Unpin Orders: board' : 'Pin Orders: board'"
      :pinned="pinned"
      :full="!pins.canPinMore.value"
      full-text="You can keep up to 3 pins"
      :busy="pins.busy.value"
      @toggle="pins.toggle(here)"
    />
  </p>
  <p>Pinned: {{ pins.pins.value.map((pin) => pin.location).join(", ") || "none" }}</p>
</template>
