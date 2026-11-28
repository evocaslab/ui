<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from "vue";

import DialogTitle from "./DialogTitle.vue";
import MovableDialog from "./MovableDialog.vue";
import { fmt } from "./lists/listText";
import "./shell/shell.css";
import { useShellText } from "./shell/shellText";
import { filterCommands, formatKeys } from "./shell/shortcuts";
import type { Command } from "./shell/shortcuts";

/**
 * A command palette: a dialog (`v-model` is open) with a search field and the matching `commands` (a combobox over a
 * listbox: type to filter by every word, Arrow Up/Down, Home/End move, Enter runs, Esc closes). The palette closes first,
 * then runs the command, so a command may open another dialog. The count of matches is announced. Bind it to Ctrl/Cmd+K
 * with `useShortcuts`; pass the registry's `shortcuts` as `commands` to make every shortcut searchable. Texts come from
 * `uiShellConfigKey`, the title and placeholder from the props.
 */
const props = defineProps<{ commands: readonly Command[]; title?: string | undefined; placeholder?: string | undefined }>();
const open = defineModel<boolean>({ required: true });
const text = useShellText();
const base = `ui-palette-${useId()}`;
const query = ref("");
const active = ref(0);
const input = ref<HTMLInputElement | null>(null);

const matches = computed(() => filterCommands(props.commands, query.value));
const activeId = computed(() => (matches.value[active.value] === undefined ? undefined : `${base}-${active.value}`));

watch(query, () => (active.value = 0));
watch(open, (isOpen) => {
  if (isOpen) {
    query.value = "";
    active.value = 0;
  }
});

function focusInput(): void {
  void nextTick(() => input.value?.focus());
}

function run(command: Command | undefined): void {
  if (command === undefined) return;
  open.value = false;
  command.run();
}

function onKey(event: KeyboardEvent): void {
  const last = matches.value.length - 1;
  if (event.key === "ArrowDown") active.value = active.value >= last ? 0 : active.value + 1;
  else if (event.key === "ArrowUp") active.value = active.value <= 0 ? Math.max(last, 0) : active.value - 1;
  else if (event.key === "Home") active.value = 0;
  else if (event.key === "End") active.value = Math.max(last, 0);
  else if (event.key === "Enter") run(matches.value[active.value]);
  else return;
  event.preventDefault();
}
</script>

<template>
  <MovableDialog v-model="open" name="palette" :expandable="false" max-width="560" @after-enter="focusInput">
    <v-card data-testid="command-palette">
      <DialogTitle :on-close="() => (open = false)">{{ title ?? text.paletteTitle }}</DialogTitle>
      <v-card-text class="ui-palette">
        <input
          ref="input"
          v-model="query"
          class="ui-palette__input"
          type="text"
          role="combobox"
          autocomplete="off"
          aria-expanded="true"
          :aria-controls="`${base}-list`"
          :aria-activedescendant="activeId"
          :aria-label="placeholder ?? text.palettePlaceholder"
          :placeholder="placeholder ?? text.palettePlaceholder"
          data-autofocus
          @keydown="onKey"
        />
        <ul :id="`${base}-list`" class="ui-palette__list" role="listbox" :aria-label="title ?? text.paletteTitle">
          <!-- eslint-disable-next-line vuejs-accessibility/click-events-have-key-events, vuejs-accessibility/interactive-supports-focus -- APG combobox: options are never focused, the input keeps focus (aria-activedescendant) and handles the keys; click is the mouse shortcut -->
          <li
            v-for="(command, index) in matches"
            :id="`${base}-${index}`"
            :key="command.id"
            class="ui-palette__option"
            role="option"
            :aria-selected="index === active"
            :data-active="index === active"
            @click="run(command)"
            @mousemove="active = index"
          >
            <span class="ui-palette__label">{{ command.label }}</span>
            <span v-if="command.group !== undefined" class="ui-palette__group">{{ command.group }}</span>
            <span v-if="command.keys !== undefined" class="ui-palette__keys"

              ><template v-for="(cap, i) in formatKeys(command.keys)" :key="i"><kbd class="ui-kbd">{{ cap }}</kbd>{{ " " }}</template></span
            >
          </li>
        </ul>
        <p class="ui-palette__status" role="status">{{ matches.length === 0 ? text.paletteEmpty : fmt(text.paletteResults, { n: matches.length }) }}</p>
      </v-card-text>
    </v-card>
  </MovableDialog>
</template>
