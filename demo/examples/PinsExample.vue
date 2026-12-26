<script setup lang="ts">
import { computed } from "vue";
import { encodeLocation, type PinAccess, type PinsStore, UiPinnedLinks, UiPinToggle, usePins } from "@evocaslab/ui";

// An app passes its own store to keep pins per user on the server; this one starts with three pins in memory
// (browserPinsStore(), the default, keeps them in localStorage).
let saved = [{ location: "reports" }, { location: "users", label: "Team" }, { location: "archive" }];
const store: PinsStore = {
  read: () => saved,
  write: (list) => {
    saved = list;
  },
};
const pins = usePins(store, { max: 4 });
const here = encodeLocation("orders", { view: "board", q: "late" }, ["view"]);
const pinned = computed(() => pins.isPinned(here));
const names: Record<string, string> = { reports: "Reports", users: "Users", archive: "Archive" };
const labelOf = (location: string): string => names[location] ?? "Orders: board";
// The archive page was removed: its pin is greyed and the bar offers to remove it.
const isAccessible = (location: string): PinAccess => (location === "archive" ? "gone" : "ok");
</script>

<template>
  <UiPinnedLinks
    data-demo-state="pin-gone"
    :pins="pins"
    :resolve="(location) => `#${location}`"
    :label-of="labelOf"
    :is-accessible="isAccessible"
    current="reports"
  />
  <p>
    Orders: board
    <UiPinToggle
      :label="pinned ? 'Unpin Orders: board' : 'Pin Orders: board'"
      :pinned="pinned"
      :full="!pins.canPinMore.value"
      full-text="You can keep up to 4 pins"
      :busy="pins.busy.value"
      @toggle="pins.toggle(here)"
    />
  </p>
</template>
