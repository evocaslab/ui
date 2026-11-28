<script setup lang="ts">
import { ref } from "vue";

import { UiCommandPalette, UiShortcutsHelp, useShortcuts } from "@evocaslab/ui";

const palette = ref(false);
const help = ref(false);
const log = ref("Press Ctrl/Cmd+K or ?");

// One registry: these bindings are searchable in the palette and listed in the help.
const registry = useShortcuts([
  { id: "palette", keys: "mod+k", label: "Open the command palette", group: "General", run: () => (palette.value = true) },
  { id: "help", keys: "?", label: "Show keyboard shortcuts", group: "General", run: () => (help.value = true) },
  { id: "new", keys: "alt+n", label: "New item", group: "Items", run: () => (log.value = "new item") },
]);
// A command without a key lives only in the palette.
const commands = [...registry.shortcuts.value, { id: "export", label: "Export as CSV", group: "Items", run: () => (log.value = "exported") }];
</script>

<template>
  <button type="button" @click="palette = true">Open palette</button>
  <button type="button" @click="help = true">Shortcuts</button>
  <input aria-label="Try typing a ? here" placeholder="Typing here does not trigger ?" />
  <p>{{ log }}</p>
  <UiCommandPalette v-model="palette" :commands="commands" />
  <UiShortcutsHelp v-model="help" />
</template>
