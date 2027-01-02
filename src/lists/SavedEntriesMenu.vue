<script setup lang="ts">
import { held } from "../shell/keepFocus";
import "./lists.css";
import { computed, nextTick, ref, useId, useTemplateRef } from "vue";

import { ICON_FILTER_OUTLINE } from "../theme/icons";

import { fmt } from "./listText";
import { usePanelAlign } from "./panelAlign";
import type { MenuEntry, MenuText } from "./savedEntriesMenu";

/**
 * The menu of saved entries (views of a list, dashboards of a page), drawing only: rows with default and remove, the
 * inline confirm, the name form and its keys. What the entries are and what a change does is the caller's.
 */
const props = defineProps<{
  entries: readonly MenuEntry[];
  text: MenuText;
  /** Keep the third button column for the `pin` slot. */
  withPins?: boolean;
  /** No new entry can be saved now. */
  noSave?: boolean;
  /** Save under the typed name: the message to show when it cannot, else null (the form closes). */
  save: (name: string) => string | null;
}>();
const emit = defineEmits<{ apply: [name: string]; setDefault: [name: string]; remove: [name: string]; formClosed: [] }>();
const uid = useId();
const name = ref("");
const pending = ref<string | null>(null);
const saveError = ref("");
const root = useTemplateRef<HTMLDetailsElement>("root");
const { alignEnd, onToggle } = usePanelAlign(root);
// The save form: closed until asked for, so the menu opens as a list and not as a form.
const saving = ref(false);

const STAR = "M12 3.5l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 17l-5.4 3 1.2-6-4.5-4.2 6.1-.7z";

/** The user's own entries first, then one group per person who shares some; each keeps the given order. */
const groups = computed<{ owner: string | undefined; entries: MenuEntry[] }[]>(() => {
  const own: MenuEntry[] = [];
  const shared = new Map<string, MenuEntry[]>();
  for (const entry of props.entries) {
    if (entry.owner === undefined) own.push(entry);
    else shared.set(entry.owner, [...(shared.get(entry.owner) ?? []), entry]);
  }
  const others = [...shared].map(([owner, entries]) => ({ owner, entries }));
  return own.length > 0 ? [{ owner: undefined, entries: own }, ...others] : others;
});

const removable = (entry: MenuEntry): boolean => entry.owner === undefined && entry.fixed !== true;
const defaultLabel = (entry: MenuEntry): string => (entry.isDefault === true ? props.text.isDefault : fmt(props.text.setDefault, { n: entry.name }));

/** Focus the first match inside the menu once it is drawn. */
function focusOn(...selectors: string[]): void {
  void nextTick(() => {
    for (const selector of selectors) {
      const found = root.value?.querySelector<HTMLElement>(selector);
      if (found) {
        found.focus();
        return;
      }
    }
  });
}

function openForm(): void {
  saving.value = true;
  focusOn("[data-view-name]");
}
function closeForm(): void {
  saving.value = false;
  name.value = "";
  saveError.value = "";
  emit("formClosed");
  focusOn("[data-save-open]");
}

function submit(): void {
  if (name.value.trim() === "") return;
  const error = props.save(name.value);
  if (error === null) closeForm();
  else saveError.value = error;
}

function onKey(event: KeyboardEvent, entry: MenuEntry): void {
  const buttons = [...(root.value?.querySelectorAll<HTMLButtonElement>("[data-view-apply]") ?? [])];
  const at = buttons.indexOf(event.currentTarget as HTMLButtonElement); // reason: the handler is bound to these buttons
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    const next = buttons[(at + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length];
    next?.focus();
  } else if (event.key === "Delete" && removable(entry)) {
    event.preventDefault();
    askRemove(entry.name);
  }
}

/** Escape in layers: the question or the name field first, then the menu; a dialog keeps its own. */
function onEscape(event: KeyboardEvent): void {
  if (event.defaultPrevented || root.value?.open !== true) return;
  if (event.target instanceof Element && event.target.closest("dialog, [role=dialog]") !== null) return;
  event.preventDefault();
  event.stopPropagation();
  if (pending.value !== null) keep(pending.value);
  else if (saving.value) closeForm();
  else {
    root.value.open = false;
    root.value.querySelector("summary")?.focus();
  }
}

function askRemove(entryName: string): void {
  pending.value = entryName;
  focusOn("[data-confirm-remove]");
}
function keep(entryName: string): void {
  pending.value = null;
  focusOn(`[data-view-entry="${CSS.escape(entryName)}"] [data-view-apply]`);
}

function confirmRemove(entryName: string): void {
  emit("remove", entryName);
  pending.value = null;
  focusOn("[data-view-apply]", "[data-save-open]");
}
</script>

<template>
  <details ref="root" class="ui-list__pop ui-views" :data-align="alignEnd ? 'end' : undefined" @toggle="onToggle" @keydown.esc="onEscape">
    <summary class="ui-list__btn">{{ text.button }}</summary>
    <div>
      <template v-for="(group, at) in groups" :key="group.owner ?? ''">
        <p v-if="group.owner !== undefined" :id="`${uid}-${at}`" class="ui-views__owner" data-view-owner>{{ fmt(text.sharedBy, { owner: group.owner }) }}</p>
        <ul class="ui-views__list" :aria-label="group.owner === undefined ? text.list : undefined" :aria-labelledby="group.owner === undefined ? undefined : `${uid}-${at}`">
          <li v-for="entry in group.entries" :key="entry.name" class="ui-views__row" :data-view-entry="entry.name">
            <div v-if="pending === entry.name" class="ui-views__ask">
              <span role="alert">{{ fmt(text.confirmRemove, { n: entry.name }) }}</span>
              <button type="button" class="ui-list__btn ui-list__btn--danger" data-confirm-remove @click="confirmRemove(entry.name)">
                {{ text.confirm }}
              </button>
              <button type="button" class="ui-list__btn" @click="keep(entry.name)">{{ text.cancel }}</button>
            </div>
            <template v-else>
              <button
                type="button"
                class="ui-list__btn ui-views__item"
                :class="{ 'ui-views__filter': entry.filterLabel !== undefined }"
                data-view-apply
                :data-saved-filter="entry.filterLabel === undefined ? undefined : ''"
                :aria-label="entry.filterLabel"
                :aria-current="entry.current ? 'true' : undefined"
                @click="emit('apply', entry.name)"
                @keydown="onKey($event, entry)"
              >
                <svg v-if="entry.filterLabel !== undefined" class="ui-views__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="ICON_FILTER_OUTLINE" /></svg>
                {{ entry.title ?? entry.name }}
              </button>
              <span class="ui-views__actions" :data-pins="withPins ? '' : undefined">
                <button
                  v-if="entry.isDefault !== undefined"
                  type="button"
                  class="ui-list__btn ui-views__action"
                  data-view-default
                  :aria-pressed="entry.isDefault"
                  :aria-label="defaultLabel(entry)"
                  v-bind="held(entry.isDefault)"
                  :title="defaultLabel(entry)"
                  @click="emit('setDefault', entry.name)"
                >
                  <svg class="ui-views__glyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="STAR" :fill="entry.isDefault ? 'currentColor' : 'none'" /></svg>
                </button>
                <slot name="pin" :entry="entry" />
                <button
                  v-if="removable(entry)"
                  type="button"
                  class="ui-list__btn ui-views__action ui-views__remove"
                  :aria-label="fmt(text.remove, { n: entry.name })"
                  :title="fmt(text.remove, { n: entry.name })"
                  @click="askRemove(entry.name)"
                >
                  <svg class="ui-views__glyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
              </span>
              <small v-if="entry.note" class="ui-views__tokens" data-view-tokens>{{ entry.note }}</small>
            </template>
          </li>
        </ul>
      </template>
      <p v-if="groups.length === 0" class="ui-views__none">{{ text.none }}</p>
      <div class="ui-views__foot">
        <form v-if="saving" @submit.prevent="submit">
          <input v-model="name" type="text" data-view-name :aria-label="text.nameLabel" :placeholder="text.nameLabel" />
          <slot name="options" />
          <p v-if="saveError !== ''" role="alert">{{ saveError }}</p>
          <button type="submit" class="ui-list__btn ui-list__btn--primary" :disabled="name.trim() === ''">{{ text.submit }}</button>
          <button type="button" class="ui-list__btn" data-save-cancel @click="closeForm">{{ text.cancel }}</button>
        </form>
        <button v-else type="button" class="ui-list__btn ui-views__item" data-save-open :disabled="noSave" @click="openForm">
          <svg class="ui-views__glyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 5v14M5 12h14" /></svg>
          {{ text.saveOpen }}
        </button>
        <slot name="foot" />
      </div>
      <slot name="after" />
    </div>
  </details>
</template>
