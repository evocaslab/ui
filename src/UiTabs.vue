<script setup lang="ts">
import { computed, nextTick, onMounted, useId, useTemplateRef, watch } from "vue";

import type { UiTabItem } from "./tabItem";
import "./tabs.css";

/**
 * Tabs that switch a view of one page (never navigation: a tab has no path or permission of its own). The WAI-ARIA tabs
 * pattern: `role="tablist"`, `tab`, `tabpanel`, `aria-selected`, `aria-controls`, `aria-labelledby`, a roving
 * `tabindex`. Click selects; the arrow keys (wrapping), Home and End move focus and select at once (automatic
 * activation); Tab leaves the list for the panel. With a selected id that no tab has (an old link), Tab still reaches
 * the first tab. Bind the selected id with `v-model`; `useTabQuery` keeps it in the
 * address (`?tab=`). A tab has an `id`, a `label`, an optional MDI `icon` path and an optional `badge` (a count or
 * "recommended") with an optional `badgeLabel` for screen readers, and an optional `title` tooltip. Panels: a slot per
 * tab id (`#<id>`), else the scoped `default` slot `{ id }`. Only the selected panel renders content; `keep` renders
 * them all and hides the others, so a form keeps its input across tabs. Set `panels` to `false` for a tab-list-only
 * mode when the panels live in the parent (no tabpanels are rendered and `aria-controls` is omitted). Use the `#end`
 * slot for trailing controls in the tab row (outside `role="tablist"`). Below 560 px the tab list stays on one
 * horizontally scrollable row and keeps the selected tab visible. `label` names the list for screen readers.
 */
const props = withDefaults(
  defineProps<{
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
    /** Render the tabpanels and wire `aria-controls` (default true). Set false when the panels live outside. */
    panels?: boolean;
  }>(),
  { panels: true },
);
const model = defineModel<string>({ required: true });
const uid = useId();
const list = useTemplateRef<HTMLElement>("list");

/** The one tab in the Tab order: the selected one, else the first, or the keyboard could not enter the list. */
const entry = computed(() => (props.tabs.some((tab) => tab.id === model.value) ? model.value : props.tabs[0]?.id));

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

function keepActiveVisible(): void {
  const container = list.value;
  if (container === null || container.scrollWidth <= container.clientWidth) return;
  const active = container.querySelector<HTMLElement>(`[data-tab-id="${CSS.escape(model.value)}"]`);
  if (active === null) return;
  const box = container.getBoundingClientRect();
  const tab = active.getBoundingClientRect();
  if (tab.left < box.left) container.scrollLeft -= box.left - tab.left;
  else if (tab.right > box.right) container.scrollLeft += tab.right - box.right;
}

// Advisory, as `UiNav` does for the menu: a tab without an icon is easy to forget and hard to see in review.
if (import.meta.env.DEV) {
  watch(
    () => props.tabs.filter((tab) => !tab.icon).map((tab) => tab.id).join(", "),
    (missing) => {
      if (missing !== "") console.warn(`[ui] tabs without an icon: ${missing} (give each an MDI path as \`icon\`)`);
    },
    { immediate: true },
  );
}

onMounted(keepActiveVisible);
watch(model, () => {
  void nextTick(keepActiveVisible);
});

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
    <div class="ui-tabs__bar">
      <div ref="list" class="ui-tabs__list" :class="tablistClass" role="tablist" :aria-label="label">
        <button
          v-for="tab in tabs"
          :id="tabId(tab.id)"
          :key="tab.id"
          type="button"
          role="tab"
          class="ui-tabs__tab"
          :data-tab-id="tab.id"
          :title="tab.title"
          :aria-selected="model === tab.id"
          :aria-controls="panels ? panelId(tab.id) : undefined"
          :tabindex="entry === tab.id ? 0 : -1"
          @click="model = tab.id"
          @keydown="onKey($event, tab.id)"
        >
          <svg v-if="tab.icon" class="ui-tabs__icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path :d="tab.icon" fill="currentColor" /></svg>
          <span>{{ tab.label }}</span>
          <span v-if="tab.badge" class="ui-tabs__badge">
            <template v-if="tab.badgeLabel">
              <span aria-hidden="true">{{ tab.badge }}</span>
              <span class="ui-tabs__sr">{{ tab.badgeLabel }}</span>
            </template>
            <template v-else>{{ tab.badge }}</template>
          </span>
        </button>
      </div>
      <div v-if="$slots.end" class="ui-tabs__end"><slot name="end" /></div>
    </div>
    <template v-if="panels">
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
    </template>
  </div>
</template>
