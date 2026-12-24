<script setup lang="ts">
import { computed } from "vue";

import DialogTitle from "./DialogTitle.vue";
import { useUiIcons, vuetifyIcon } from "./icons";
import MovableDialog from "./MovableDialog.vue";
import "./shell/shell.css";
import type { PageHelpDefinition } from "./shell/pageHelp";
import { ariaKeyshortcuts, sharedShortcuts, useShortcuts } from "./shell/shortcuts";
import type { ShortcutRegistry } from "./shell/shortcuts";
import { useShellText } from "./shell/shellText";

/**
 * Help for the current page: a help button for the top bar (put it in the shell's `tools` or `actions` slot) and the
 * dialog it opens, which shows the page's `help` (a `PageHelpDefinition`: title, intro, sections of short points), defined once
 * per page, for example in the route's `meta`. Without `help` (a page that has none) the button is not shown and F1 does
 * nothing, so the browser's own F1 is left alone there. F1 (`keys`) opens the dialog from anywhere on the page, and is
 * listed in `UiShortcutsHelp`; Esc and Close shut it and focus returns to what had it. `v-model` is the open state when
 * the app wants to control it. The button is named by shell text `pageHelp` and points to its key with `aria-keyshortcuts`.
 * F1 is a single key, so (like every one) it does not fire while typing in a field and the single-key switch turns it off.
 */
const props = withDefaults(defineProps<{ help?: PageHelpDefinition | undefined; keys?: string; registry?: ShortcutRegistry }>(), {
  help: undefined,
  keys: "f1",
  registry: () => sharedShortcuts,
});
const open = defineModel<boolean>({ default: false });
const text = useShellText();
const helpIcon = vuetifyIcon(useUiIcons()("help", true));

useShortcuts(
  [{ id: "page-help", keys: props.keys, label: text.pageHelp, group: text.paletteGroupHelp, when: () => props.help !== undefined, run: () => (open.value = true) }],
  props.registry,
);
const keyshortcuts = computed(() => ariaKeyshortcuts(props.keys));
</script>

<template>
  <template v-if="help !== undefined">
    <v-btn :icon="helpIcon" variant="text" :aria-label="text.pageHelp" :title="text.pageHelp" :aria-keyshortcuts="keyshortcuts" data-testid="page-help-button" @click="open = true" />
    <MovableDialog v-model="open" name="page-help" :expandable="false" max-width="560">
      <v-card data-testid="page-help">
        <DialogTitle :on-close="() => (open = false)">{{ help.title }}</DialogTitle>
        <v-card-text>
          <p v-if="help.intro" class="mb-3">{{ help.intro }}</p>
          <section v-for="section in help.sections ?? []" :key="section.heading" class="ui-pagehelp__section">
            <h3 class="ui-pagehelp__heading">{{ section.heading }}</h3>
            <ul class="ui-pagehelp__list">
              <li v-for="item in section.items" :key="item">{{ item }}</li>
            </ul>
          </section>
        </v-card-text>
      </v-card>
    </MovableDialog>
  </template>
</template>
