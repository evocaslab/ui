<script setup lang="ts">
import { computed } from "vue";

import DialogTitle from "./DialogTitle.vue";
import MovableDialog from "./MovableDialog.vue";
import "./shell/shell.css";
import { formatKeys, isSingleKey, sharedShortcuts } from "./shell/shortcuts";
import type { ShortcutRegistry } from "./shell/shortcuts";
import { useShellText } from "./shell/shellText";

/**
 * The keyboard shortcuts help: a dialog (`v-model` is open) that lists every shortcut registered in `registry`
 * (default: the shared one `useShortcuts` fills), grouped by `Shortcut.group` and written as key caps. It reads the
 * registry, so a shortcut an app or a page adds shows up with no second list to keep. Bind it to "?" with a shortcut of
 * your own. When any shortcut is a single key it offers a switch that turns those off (`registry.singleKeys`, WCAG
 * 2.1.4); the keys show as `kbd` caps. Texts come from `uiShellConfigKey`.
 */
const props = withDefaults(defineProps<{ registry?: ShortcutRegistry }>(), { registry: () => sharedShortcuts });
const open = defineModel<boolean>({ required: true });
const text = useShellText();

const hasSingleKeys = computed(() => props.registry.shortcuts.value.some((shortcut) => isSingleKey(shortcut.keys)));
const groups = computed(() => {
  const byGroup = new Map<string, { id: string; label: string; caps: string[] }[]>();
  for (const shortcut of props.registry.shortcuts.value) {
    if (shortcut.when?.() === false) continue;
    const key = shortcut.group ?? "";
    const rows = byGroup.get(key) ?? [];
    rows.push({ id: shortcut.id, label: shortcut.label, caps: formatKeys(shortcut.keys) });
    byGroup.set(key, rows);
  }
  return [...byGroup].map(([name, rows]) => ({ name, rows }));
});
</script>

<template>
  <MovableDialog v-model="open" name="shortcuts" :expandable="false" max-width="520">
    <v-card data-testid="shortcuts-help">
      <DialogTitle :on-close="() => (open = false)">{{ text.shortcutsTitle }}</DialogTitle>
      <v-card-text>
        <p v-if="groups.length === 0">{{ text.shortcutsEmpty }}</p>
        <label v-if="hasSingleKeys" class="ui-shortcuts__switch">
          <input v-model="registry.singleKeys.value" type="checkbox" data-testid="shortcuts-single-keys" />
          {{ text.shortcutsSingleKeys }}
        </label>
        <section v-for="group in groups" :key="group.name" class="ui-shortcuts__group">
          <h3 v-if="group.name !== ''" class="ui-shortcuts__heading">{{ group.name }}</h3>
          <dl class="ui-shortcuts__list">
            <div v-for="row in group.rows" :key="row.id" class="ui-shortcuts__row">
              <dt>{{ row.label }}</dt>
              <dd>
                <template v-for="(cap, index) in row.caps" :key="index"><kbd class="ui-kbd">{{ cap }}</kbd>{{ " " }}</template>
              </dd>
            </div>
          </dl>
        </section>
      </v-card-text>
    </v-card>
  </MovableDialog>
</template>
