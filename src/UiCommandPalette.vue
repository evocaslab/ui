<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, useId, watch } from "vue";

import DialogTitle from "./DialogTitle.vue";
import MovableDialog from "./MovableDialog.vue";
import { fmt } from "./lists/listText";
// The group colours of the menu tint the command icons too.
import "./nav/nav.css";
import { isIconPath } from "./nav/navDefinition";
import "./shell/shell.css";
import { useShellText } from "./shell/shellText";
import { createRecents, type CommandProvider, type CommandRecents } from "./shell/commands";
import { filterCommands, formatKeys } from "./shell/shortcuts";
import type { Command } from "./shell/shortcuts";

/**
 * A command palette: a dialog (`v-model` is open) with a search field and the matching `commands` (a combobox over a
 * listbox: type to filter by every word, Arrow Up/Down, Home/End move, Enter runs, Esc closes). The palette closes first,
 * then runs the command, so a command may open another dialog. A match is exact, by label, group and `keywords`, or fuzzy
 * (letters in order); a command whose `when` returns false is hidden. With an empty search the recent commands come
 * first under a heading, then the rest under their `group` headings; a search shows one ranked list. The count of matches is announced. Bind it to Ctrl/Cmd+K
 * with `useShortcuts`; pass the registry's `shortcuts` as `commands` to make every shortcut searchable. Texts come from
 * `uiShellConfigKey`, the title and placeholder from the props. A command with an `icon` (an SVG path) shows it before
 * its label, tinted by `color` (the menu's group colours), hidden from assistive technology; rows without one stay
 * aligned with them. The `footer` slot sits under the list (key hints, a link).
 * For matches the app has to fetch (records, a server search), either pass an async `provider(query, signal)` (aborted
 * when superseded or closed; stale answers are dropped and `text.busy` is announced while pending) or listen to `query`
 * (on open and on every change) and pass them as `results` with `searching`. Both are shown unfiltered after the local
 * matches and only while there is a query; duplicate ids are left out. Commands with `kind` show a short kind label.
 */
const props = defineProps<{
  commands: readonly Command[];
  title?: string | undefined;
  placeholder?: string | undefined;
  /** Where run commands are remembered (`createRecents({ storageKey })` keeps them across visits); default: in memory. */
  recents?: CommandRecents | undefined;
  /** Async source of extra matches for a non-empty query; receives an AbortSignal cancelled on change or close. */
  provider?: CommandProvider | undefined;
  /** The app's own matches for the last `query`, shown unfiltered after the local ones. */
  results?: readonly Command[] | undefined;
  /** The app is still fetching `results`. */
  searching?: boolean | undefined;
}>();
const emit = defineEmits<{ query: [query: string] }>();
const open = defineModel<boolean>({ required: true });
const text = useShellText();
const base = `ui-palette-${useId()}`;
const query = ref("");
const active = ref(0);
const input = ref<HTMLInputElement | null>(null);

const ownRecents = createRecents();
const recentIds = computed(() => (props.recents ?? ownRecents).ids.value);
const providerResults = shallowRef<readonly Command[]>([]);
const providerBusy = ref(false);
let providerController: AbortController | null = null;
let providerSeq = 0;

function cancelProvider(): void {
  providerController?.abort();
  providerController = null;
  providerSeq += 1;
  providerBusy.value = false;
}

function runProvider(value: string): void {
  cancelProvider();
  providerResults.value = [];
  const fn = props.provider;
  if (fn === undefined || !open.value || value.trim() === "") {
    return;
  }
  const seq = providerSeq;
  const controller = new AbortController();
  providerController = controller;
  providerBusy.value = true;
  let pending: Promise<readonly Command[]>;
  try {
    pending = fn(value, controller.signal);
  } catch {
    if (seq === providerSeq) {
      providerResults.value = [];
      providerBusy.value = false;
      providerController = null;
    }
    return;
  }
  pending
    .then(
      (items) => {
        if (seq !== providerSeq || controller.signal.aborted) return;
        providerResults.value = items;
      },
      () => {
        if (seq !== providerSeq || controller.signal.aborted) return;
        providerResults.value = [];
      },
    )
    .finally(() => {
      if (seq === providerSeq) {
        providerBusy.value = false;
        providerController = null;
      }
    });
}

const available = (command: Command): boolean => command.when?.() !== false;
const matches = computed(() => {
  const local = filterCommands(props.commands.filter(available), query.value);
  if (query.value.trim() === "") return local;
  const known = new Set(local.map((command) => command.id));
  const extra = [...(props.results ?? []), ...providerResults.value].filter((command) => {
    if (known.has(command.id) || !available(command)) return false;
    known.add(command.id);
    return true;
  });
  return [...local, ...extra];
});
const status = computed(() => {
  if (props.searching === true || providerBusy.value) return text.busy;
  return matches.value.length === 0 ? text.paletteEmpty : fmt(text.paletteResults, { n: matches.value.length });
});

interface Row {
  command: Command;
  index: number;
}
interface Section {
  key: string;
  heading: string | undefined;
  showGroup: boolean;
  rows: Row[];
}
const sections = computed<Section[]>(() => {
  const groups: { key: string; heading: string | undefined; showGroup: boolean; items: Command[] }[] = [];
  if (query.value.trim() !== "") {
    groups.push({ key: "results", heading: undefined, showGroup: true, items: matches.value });
  } else {
    const recent = recentIds.value.flatMap((id) => matches.value.filter((command) => command.id === id));
    if (recent.length > 0) groups.push({ key: "recent", heading: text.paletteRecent, showGroup: true, items: recent });
    const byGroup = new Map<string | undefined, Command[]>();
    for (const command of matches.value) {
      if (recent.includes(command)) continue;
      byGroup.set(command.group, [...(byGroup.get(command.group) ?? []), command]);
    }
    const ungrouped = byGroup.get(undefined);
    if (ungrouped !== undefined) groups.push({ key: "none", heading: undefined, showGroup: false, items: ungrouped });
    for (const [group, items] of byGroup) if (group !== undefined) groups.push({ key: `g-${group}`, heading: group, showGroup: false, items });
  }
  let index = 0;
  return groups.map((group) => ({ ...group, rows: group.items.map((command) => ({ command, index: index++ })) }));
});
// The commands in the order on screen (Recent and groups reorder `matches`): the keyboard moves over this list.
const shown = computed(() => sections.value.flatMap((section) => section.rows.map((row) => row.command)));
const activeId = computed(() => (shown.value[active.value] === undefined ? undefined : `${base}-${active.value}`));
const hasIcons = computed(() => shown.value.some((command) => isIconPath(command.icon)));

watch(query, (value) => {
  active.value = 0;
  if (open.value) {
    emit("query", value);
    runProvider(value);
  }
});
watch(
  () => props.provider,
  () => {
    runProvider(query.value);
  },
);
watch(
  open,
  (isOpen) => {
    if (!isOpen) {
      cancelProvider();
      providerResults.value = [];
      return;
    }
    // A query left from last time is reported by the watcher above when it is cleared; an empty one is reported here.
    if (query.value === "") emit("query", "");
    else query.value = "";
    active.value = 0;
  },
  { immediate: true },
);
onBeforeUnmount(cancelProvider);

function focusInput(): void {
  void nextTick(() => input.value?.focus());
}

function run(command: Command | undefined): void {
  if (command === undefined) return;
  open.value = false;
  (props.recents ?? ownRecents).remember(command.id);
  command.run();
}

function onKey(event: KeyboardEvent): void {
  const last = shown.value.length - 1;
  if (event.key === "ArrowDown") active.value = active.value >= last ? 0 : active.value + 1;
  else if (event.key === "ArrowUp") active.value = active.value <= 0 ? Math.max(last, 0) : active.value - 1;
  else if (event.key === "Home") active.value = 0;
  else if (event.key === "End") active.value = Math.max(last, 0);
  else if (event.key === "Enter") run(shown.value[active.value]);
  else return;
  event.preventDefault();
  // The list scrolls: the highlighted row must be on screen (aria-activedescendant does not scroll to it).
  void nextTick(() => document.getElementById(`${base}-${String(active.value)}`)?.scrollIntoView?.({ block: "nearest" }));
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
        <ul :id="`${base}-list`" class="ui-palette__list" :class="{ 'ui-palette__list--icons': hasIcons }" role="listbox" :aria-label="title ?? text.paletteTitle">
          <li v-for="section in sections" :key="section.key" role="presentation" class="ui-palette__section">
            <span v-if="section.heading !== undefined" :id="`${base}-h-${section.key}`" class="ui-palette__heading">{{ section.heading }}</span>
            <ul class="ui-palette__rows" role="group" :aria-labelledby="section.heading === undefined ? undefined : `${base}-h-${section.key}`">
              <!-- eslint-disable-next-line vuejs-accessibility/click-events-have-key-events, vuejs-accessibility/interactive-supports-focus -- APG combobox: options are never focused, the input keeps focus (aria-activedescendant) and handles the keys; click is the mouse shortcut -->
              <li
                v-for="{ command, index } in section.rows"
                :id="`${base}-${index}`"
                :key="command.id"
                class="ui-palette__option"
                role="option"
                :aria-selected="index === active"
                :data-active="index === active"
                @click="run(command)"
                @mousemove="active = index"
              >
                <span v-if="isIconPath(command.icon)" class="ui-palette__icon" :data-color="command.color" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" focusable="false"><path :d="command.icon" fill="currentColor" /></svg></span>
                <span class="ui-palette__label">{{ command.label }}</span>
                <span v-if="command.kind !== undefined" class="ui-palette__kind">{{ command.kind }}</span>
                <span v-if="section.showGroup && command.group !== undefined" class="ui-palette__group">{{ command.group }}</span>
                <span v-if="command.keys !== undefined" class="ui-palette__keys"
                  ><template v-for="(cap, i) in formatKeys(command.keys)" :key="i"><kbd class="ui-kbd">{{ cap }}</kbd>{{ " " }}</template></span
                >
              </li>
            </ul>
          </li>
        </ul>
        <p class="ui-palette__status" role="status">{{ status }}</p>
        <slot name="footer" />
      </v-card-text>
    </v-card>
  </MovableDialog>
</template>
