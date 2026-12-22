<script setup lang="ts">
import { computed, ref } from "vue";

import { UiCommandPalette, UiShortcutsHelp, builtinCommands, createRecents, useCommandPaletteKeys, useCommands, useShellText, useShortcuts } from "@evocaslab/ui";

const palette = ref(false);
const help = ref(false);
const log = ref("Press Ctrl/Cmd+K, or / outside a field, or ?");
const hasItems = ref(false);
const text = useShellText();

// Ctrl/Cmd+K and / open the palette; ? opens the help. These bindings are searchable and listed in the help.
useCommandPaletteKeys(palette);
const shortcuts = useShortcuts([
  { id: "help", keys: "?", label: "Show keyboard shortcuts", group: "General", run: () => (help.value = true) },
  { id: "new", keys: "alt+n", label: "New item", group: "Items", run: () => (log.value = "new item") },
]);

// A page registers its own commands; they leave the list when the page unmounts. `when` hides one for now.
const registry = useCommands([
  { id: "export", label: "Export as CSV", group: "Items", keywords: ["download"], run: () => (log.value = "exported") },
  { id: "clear", label: "Clear the items", group: "Items", when: () => hasItems.value, run: () => (log.value = "cleared") },
]);
// The built-in groups come from callbacks; the app passes its router, language and theme switches.
useCommands(
  builtinCommands({
    text,
    nav: [
      { id: "home", label: "Home", to: "/" },
      { id: "settings", label: "Settings", to: "/settings", items: [{ id: "profile", label: "Profile", to: "/settings/profile" }] },
    ],
    go: (to) => (log.value = `go to ${to}`),
    languages: { options: [{ code: "en", label: "English" }, { code: "de", label: "Deutsch" }], set: (code) => (log.value = `language ${code}`) },
    themes: { options: [{ id: "light", label: "Light" }, { id: "dark", label: "Dark" }], set: (id) => (log.value = `theme ${id}`) },
    openAbout: () => (log.value = "about"),
    reportProblem: () => (log.value = "report"),
  }),
);
const commands = computed(() => [...shortcuts.shortcuts.value, ...registry.commands.value]);
// localStorage keeps the recent commands across visits; leave the key out to keep them in memory only.
const recents = createRecents({ storageKey: "ui-demo-palette-recents" });
</script>

<template>
  <button type="button" @click="palette = true">Open palette</button>
  <button type="button" @click="help = true">Shortcuts</button>
  <label><input v-model="hasItems" type="checkbox" /> Items exist (shows "Clear the items")</label>
  <input class="demo-input" aria-label="Try typing a / or ? here" placeholder="Typing here does not trigger / or ?" />
  <p>{{ log }}</p>
  <UiCommandPalette v-model="palette" :commands="commands" :recents="recents" />
  <UiShortcutsHelp v-model="help" />
</template>
