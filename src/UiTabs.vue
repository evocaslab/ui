<script setup lang="ts">
import { nextTick, useId, useTemplateRef } from "vue";

import type { UiTabItem } from "./tabs";

/**
 * Tabs that switch a view of one page (never navigation: a tab has no path or permission of its own). The WAI-ARIA tabs
 * pattern: `role="tablist"`, `tab`, `tabpanel`, `aria-selected`, `aria-controls`, `aria-labelledby`, a roving
 * `tabindex`. Click selects; the arrow keys (wrapping), Home and End move focus and select at once (automatic
 * activation); Tab leaves the list for the panel. Bind the selected id with `v-model`; `useTabQuery` keeps it in the
 * address (`?tab=`). A tab has an `id`, a `label`, an optional MDI `icon` path and an optional `badge` (a count or
 * "recommended"). Panels: a slot per tab id (`#<id>`), else the scoped `default` slot `{ id }`. Only the selected panel
 * renders content; `keep` renders them all and hides the others, so a form keeps its input across tabs. Under 560 px
 * the tab list stacks vertically (full-width rows), like the client report. `label` names the list for screen readers.
 */
const props = defineProps<{
  tabs: readonly UiTabItem[];
  label: string;
  /** Prefix of the ids: tab `${prefix}-tab-${id}`, panel `${prefix}-panel-${id}`. Default: a unique one. */
  prefix?: string;
  /** Render every panel and hide the others, instead of only the selected one. */
  keep?: boolean;
  /** Mark the selected panel `aria-busy`. */
  busy?: boolean;
  /** Extra class of the tab list (a page can hide it in print). */
  tablistClass?: string;
}>();
const model = defineModel<string>({ required: true });
const uid = useId();
const list = useTemplateRef<HTMLElement>("list");

const base = (): string => props.prefix ?? `ui-tabs-${uid}`;
const tabId = (id: string): string => `${base()}-tab-${id}`;
const panelId = (id: string): string => `${base()}-panel-${id}`;

const MOVES: Record<string, (at: number, last: number) => number> = {
  ArrowLeft: (at, last) => (at === 0 ? last : at - 1),
  ArrowUp: (at, last) => (at === 0 ? last : at - 1),
  ArrowRight: (at, last) => (at === last ? 0 : at + 1),
  ArrowDown: (at, last) => (at === last ? 0 : at + 1),
  Home: () => 0,
  End: (_at, last) => last,
};

function onKey(e: KeyboardEvent, id: string): void {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  const move = MOVES[e.key];
  if (move === undefined) return;
  const ids = props.tabs.map((t) => t.id);
  const target = ids[move(ids.indexOf(id), ids.length - 1)];
  if (target === undefined) return;
  e.preventDefault();
  model.value = target;
  void nextTick(() => list.value?.querySelector<HTMLElement>(`[data-tab-id="${CSS.escape(target)}"]`)?.focus());
}
</script>

<template>
  <div class="ui-tabs">
    <div ref="list" class="ui-tabs__list" :class="tablistClass" role="tablist" :aria-label="label">
      <button
        v-for="tab in tabs"
        :id="tabId(tab.id)"
        :key="tab.id"
        type="button"
        role="tab"
        class="ui-tabs__tab"
        :data-tab-id="tab.id"
        :aria-selected="model === tab.id"
        :aria-controls="panelId(tab.id)"
        :tabindex="model === tab.id ? 0 : -1"
        @click="model = tab.id"
        @keydown="onKey($event, tab.id)"
      >
        <svg v-if="tab.icon" class="ui-tabs__icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path :d="tab.icon" fill="currentColor" /></svg>
        <span>{{ tab.label }}</span>
        <span v-if="tab.badge" class="ui-tabs__badge">{{ tab.badge }}</span>
      </button>
    </div>
    <div
      v-for="tab in tabs"
      :id="panelId(tab.id)"
      :key="tab.id"
      role="tabpanel"
      class="ui-tabs__panel"
      :aria-labelledby="tabId(tab.id)"
      :aria-busy="busy && model === tab.id ? true : undefined"
      :hidden="model !== tab.id"
    >
      <template v-if="keep || model === tab.id">
        <slot :id="tab.id" :name="tab.id"><slot :id="tab.id" /></slot>
      </template>
    </div>
  </div>
</template>

<style>
.ui-tabs__list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
  box-shadow: inset 0 -1px 0 color-mix(in srgb, currentColor 25%, transparent);
}
.ui-tabs__tab {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 2.75rem;
  padding: 0.5rem 1rem;
  font: inherit;
  color: inherit;
  background: transparent;
  border: 0;
  border-bottom: 4px solid transparent;
  border-radius: 0.5rem 0.5rem 0 0;
  cursor: pointer;
  opacity: 0.85;
}
.ui-tabs__tab:hover {
  background: color-mix(in srgb, currentColor 8%, transparent);
  opacity: 1;
}
.ui-tabs__tab:focus-visible {
  outline: var(--focus-ring, 2px solid currentColor);
  outline-offset: calc(var(--focus-offset, 2px) * -1);
}
/* Readable without colour: bold text and a thick underline as well as the accent. */
.ui-tabs__tab[aria-selected="true"] {
  font-weight: 700;
  opacity: 1;
  background: color-mix(in srgb, currentColor 10%, transparent);
  border-bottom-color: rgb(var(--v-theme-primary, 25 118 210));
}
.ui-tabs__tab[aria-selected="true"] .ui-tabs__icon {
  color: rgb(var(--v-theme-primary, 25 118 210));
}
.ui-tabs__badge {
  font-size: 0.75rem;
  font-weight: 600;
  padding: 0 0.5rem;
  border: 1px solid currentColor;
  border-radius: 999px;
}
.ui-tabs__panel {
  padding-top: 0.75rem;
}
.ui-tabs__panel[hidden] {
  display: none;
}
@media (max-width: 559.98px) {
  .ui-tabs__list {
    flex-direction: column;
    flex-wrap: nowrap;
    box-shadow: none;
  }
  .ui-tabs__tab {
    width: 100%;
    border-bottom-width: 1px;
    border-left: 4px solid transparent;
    border-radius: 0.5rem;
  }
  .ui-tabs__tab[aria-selected="true"] {
    border-bottom-color: transparent;
    border-left-color: rgb(var(--v-theme-primary, 25 118 210));
  }
}
/* Forced colours paint every tab's border alike and drop the tint: the selected tab takes the system selection
   colours, and its focus ring moves outside so it never sits on the same colour. */
@media (forced-colors: active) {
  .ui-tabs__tab[aria-selected="true"] {
    forced-color-adjust: none;
    background: SelectedItem;
    color: SelectedItemText;
  }
  .ui-tabs__tab[aria-selected="true"] .ui-tabs__icon {
    color: SelectedItemText;
  }
  .ui-tabs__tab[aria-selected="true"]:focus-visible {
    outline-offset: var(--focus-offset, 2px);
  }
}
</style>
