<script setup lang="ts" generic="R">
import { held, useFocusWhenRemoved } from "./shell/keepFocus";
import "./lists/lists.css";
import { computed, onBeforeUnmount, ref, watch } from "vue";

import type { List } from "./lists/useList";
import type { ViewShareTarget } from "./lists/savedViews";
import type { Pins } from "./shell/pins";
import { fmt, useListText } from "./lists/listText";
import { useRovingGroups } from "./lists/useRovingGroup";
import { copyText } from "./shell/clipboard";
import UiColumnsMenu from "./UiColumnsMenu.vue";
import UiFiltersPanel from "./UiFiltersPanel.vue";
import UiListExport from "./UiListExport.vue";
import UiQuickFilters from "./UiQuickFilters.vue";
import UiSavedViewsMenu from "./UiSavedViewsMenu.vue";
import UiViewMenu from "./UiViewMenu.vue";

/**
 * The controls of a list in five labelled groups, all driven by the `list` from `useList`: FIND (search, the
 * filters panel with its count badge, "Shown filters", then the active filters as removable chips with "clear all": what
 * is filtered now), VIEWS (the saved views menu, "Reset to default" and "Copy link"; a strip under both says when the
 * view is changed), then one card for how the rows are shown: ORDER (the `order` slot, for example `UiSortChips`; absent
 * without the slot), LAYOUT (table, cards, board) and LAYOUT OPTIONS (density, columns), the last two folded into one
 * "View" menu below 820 px. FIND and VIEWS are tinted, being used most. Equal control height and
 * one gap come from the `--ui-list-control-h` and `--ui-list-gap` tokens. The bulk bar shows while rows are
 * selected. A smaller toolbar: `:saved-views="false"` drops the VIEWS group (menu, reset and copy link),
 * `:layout="false"` drops LAYOUT and LAYOUT OPTIONS, and `compact` folds VIEWS and both layout groups into one "View"
 * menu (Escape closes the innermost open menu). A list with one layout has no LAYOUT group. The search box carries `data-list-search="<list id>"` and `name` (`definition.searchName`, default
 * `<list id>-q`, so browser autofill and form checks see a named field), which `UiListView`'s `/` shortcut focuses. On a
 * phone (under 600 px) the toolbar shows only search, "Filters (n)" and a "More" button that unfolds the other controls. Typing reaches `list.query.q` after
 * `searchDelay` ms of quiet (default 250; Enter at once), so a server list fetches once per pause, not per key; with
 * `definition.searchIn` a "Search in" select beside it limits the search to one field (`query.qIn`).
 * "Copy link" (off with `:share="false"`) copies the URL of the exact view, naming the saved view the list is on; a list
 * opened from such a link shows "View: <name>" until the query changes. "Reset to default" shows while the query or the
 * layout differs from the default. While `useList` refreshes rows already on screen it shows "Refreshing…", and after
 * a skipped or failed automatic refresh "May be out of date" with a Refresh button; both are announced politely.
 * With `list.exports` it shows `UiListExport` (Export CSV dialog, Exports menu, Copy rows). With `pins` (from
 * `usePins`) the saved views menu can pin a view; `shareTargets` are whom a view can be shared with in its "Manage
 * views" dialog. With two or more filters, "Shown filters" (`UiColumnsMenu`) picks
 * which filters the panel lists and in what order (`prefs.filters`, kept by a saved view); a filter holding a value stays on.
 * A bulk action runs through `list.runBulk`: its buttons are disabled while it runs ("Working…"), and a `BulkResult`
 * it returns shows in `UiListView`'s notice (done, failed and why, Undo).
 * Keyboard (WAI-ARIA toolbar pattern, one roving tab stop per group): Tab and Shift+Tab move from group to group, each
 * group keeping one control in the Tab order (the last one focused, at first the first); Left/Right move between the
 * controls of a group and Home/End go to its first and last. Arrows stay with the search box (caret), a select, and an
 * open panel such as the filters panel or saved views, which keep their own keys. The search box and a select are Tab
 * stops of their own, so Tab goes from them to the rest of their group (the Filters button).
 */
const props = withDefaults(
  defineProps<{
    list: List<R>;
    searchDelay?: number;
    searchSubmit?: boolean;
    share?: boolean;
    savedViews?: boolean;
    layout?: boolean;
    compact?: boolean;
    pins?: Pins | undefined;
    shareTargets?: readonly ViewShareTarget[] | undefined;
  }>(),
  { searchDelay: 250, searchSubmit: false, share: true, savedViews: true, layout: true },
);
defineSlots<{ order?: () => unknown }>();
const text = useListText();
const ROVING_GROUPS = '[data-group="find"], [data-group="views"], [data-group="order"], [data-group="layout"], [data-group="options"]';
const pageIds = computed(() => props.list.rows.value.map((row) => props.list.definition.rowId(row)));
const offerAll = computed(
  () =>
    props.list.selection.pageState(pageIds.value) === "all" &&
    !props.list.selection.allMatching &&
    props.list.total.value > pageIds.value.length,
);

// The box's own text; written to the query after a pause, and follows the query when it changes elsewhere
// (clear filters, a saved view, Back).
const typed = ref(props.list.query.q);
let timer: ReturnType<typeof setTimeout> | undefined;
function flushSearch(): void {
  clearTimeout(timer);
  timer = undefined;
  if (props.list.query.q !== typed.value) props.list.query.q = typed.value;
}
watch(typed, () => {
  clearTimeout(timer);
  if (props.searchSubmit) return;
  if (props.searchDelay <= 0) flushSearch();
  else timer = setTimeout(flushSearch, props.searchDelay);
});
watch(
  () => props.list.query.q,
  (q) => {
    clearTimeout(timer);
    timer = undefined;
    typed.value = q;
  },
);
onBeforeUnmount(() => clearTimeout(timer));

// "Copy link": the outcome shows for a few seconds and is announced through the live region below.
const copied = ref("");
let copiedTimer: ReturnType<typeof setTimeout> | undefined;
async function copyLink(): Promise<void> {
  const done = await copyText(props.list.shareUrl());
  copied.value = done ? text.linkCopied : text.linkCopyFailed;
  clearTimeout(copiedTimer);
  copiedTimer = setTimeout(() => {
    copied.value = "";
  }, 4000);
}
onBeforeUnmount(() => clearTimeout(copiedTimer));
const announcement = computed(() => {
  if (copied.value !== "") return copied.value;
  if (props.list.refreshing.value) return text.refreshing;
  if (props.list.paused.value) return text.paused;
  return props.list.stale.value ? text.stale : "";
});
function setSearchIn(event: Event): void {
  const value = (event.target as HTMLSelectElement).value; // reason: the handler is bound to the search-in select
  props.list.query.qIn = value === "" ? undefined : value;
}

// "Shown filters": which filters the filters panel lists, in order (`prefs.filters`); one holding a value stays on.
const holdsValue = (key: string): boolean => (props.list.query.filters[key]?.length ?? 0) > 0 || (props.list.query.exclude?.[key]?.length ?? 0) > 0;
// Only the filters of the layout shown; the choice of the others is kept as it is.
const filterChoices = computed(() =>
  (props.list.definition.filters ?? []).filter((filter) => props.list.filterApplies(filter.key)).map((filter) => ({ key: filter.key, label: filter.label, locked: holdsValue(filter.key) })),
);
const shownKeys = computed({
  get: () => props.list.shownFilters.value.map((filter) => filter.key),
  set: (keys: string[]) => {
    const chosen = props.list.prefs.filters ?? (props.list.definition.filters ?? []).map((filter) => filter.key);
    props.list.prefs.filters = [...keys, ...chosen.filter((key) => !props.list.filterApplies(key))];
  },
});

// The chooser says how many filters are tucked away ("More filters (2)"), else "Shown filters".
const hiddenCount = computed(() => filterChoices.value.length - shownKeys.value.length);
const filtersTitle = computed(() => (hiddenCount.value > 0 ? fmt(text.moreFilters, { n: String(hiddenCount.value) }) : text.shownFilters));

// What differs from the active view, in words ("search, filters"): the badge text and its tooltip.
const changeText = computed(() => props.list.changes.value.map((change) => ({ search: text.changeSearch, sort: text.changeSort, filters: text.changeFilters, layout: text.changeLayout, refresh: text.changeRefresh })[change]).join(", "));

// Phone (under 600 px, lists.css): only search, Filters (n) and "More" show; "More" unfolds the rest.
const more = ref(false);

// One tab stop per group, arrow keys within it (see the doc comment).
const toolbar = ref<HTMLElement | null>(null);
useRovingGroups(toolbar, ROVING_GROUPS);
// "Revert", "Dismiss" and "Clear selection" take their own line or bar away.
const bulkBar = ref<HTMLElement | null>(null);
useFocusWhenRemoved(() => [props.list.modified.value, props.list.dropped.value], () => toolbar.value);
useFocusWhenRemoved(() => [props.list.selection.any.value, props.list.changeBusy.value], () => bulkBar.value);

/** Escape in the compact menu closes the innermost open disclosure and focuses its button; a dialog keeps its own. */
function closeMenu(event: KeyboardEvent): void {
  const target = event.target;
  if (!props.compact || event.defaultPrevented || !(target instanceof HTMLElement) || target.closest("dialog, [role=dialog]") !== null) return;
  const open = target.closest<HTMLDetailsElement>("details[open]");
  if (open === null || !(toolbar.value?.contains(open) ?? false)) return;
  event.preventDefault();
  event.stopPropagation();
  open.open = false;
  open.querySelector<HTMLElement>(":scope > summary")?.focus();
}
</script>

<template>
  <div ref="toolbar" class="ui-toolbar ui-list__toolbar" :data-more="more ? 'open' : 'closed'">
    <div class="ui-toolbar__group ui-toolbar__find" role="search" :aria-label="text.groupFind" data-group="find">
      <span class="ui-toolbar__title" aria-hidden="true">{{ text.groupFind }}</span>
      <input
        v-model="typed"
        type="search"
        :data-list-search="list.definition.id"
        :name="list.definition.searchName ?? `${list.definition.id}-q`"
        aria-keyshortcuts="/"
        :aria-label="text.search"
        :placeholder="text.search"
        @keydown.enter="flushSearch"
      />
      <button v-if="searchSubmit" type="button" class="ui-list__btn" data-search-submit @click="flushSearch">{{ text.search }}</button>
      <select
        v-if="(list.definition.searchIn ?? []).length > 0"
        class="ui-list__btn ui-toolbar__extra"
        data-search-in
        :aria-label="text.searchIn"
        :value="list.query.qIn ?? ''"
        @change="setSearchIn"
      >
        <option value="">{{ text.searchAllFields }}</option>
        <option v-for="field in list.definition.searchIn" :key="field.key" :value="field.key">{{ field.label }}</option>
      </select>
      <div class="ui-toolbar__extra"><UiQuickFilters :list="list" /></div>
      <UiFiltersPanel :list="list">
        <template #after-button>
          <button
            type="button"
            class="ui-list__btn ui-toolbar__more"
            data-toolbar-more
            :aria-expanded="more ? 'true' : 'false'"
            @click="more = !more"
          >
            {{ text.moreControls }}
          </button>
          <div class="ui-toolbar__extra">
            <UiColumnsMenu
              v-if="filterChoices.length > 1"
              v-model="shownKeys"
              data-shown-filters
              :columns="filterChoices"
              :title="filtersTitle"
              :reset-text="text.shownFiltersReset"
              @reset="list.prefs.filters = null"
            />
          </div>
        </template>
      </UiFiltersPanel>
    </div>

    <div class="ui-toolbar__extra">
      <div
        v-if="compact ? savedViews || layout : savedViews"
        class="ui-toolbar__group ui-toolbar__views"
        :class="{ 'ui-toolbar__compact': compact }"
        role="group"
        :aria-label="text.groupViews"
        data-group="views"
      >
        <span class="ui-toolbar__title" aria-hidden="true">{{ text.groupViews }}</span>
        <component :is="compact ? 'details' : 'div'" :class="compact ? 'ui-list__pop ui-toolbar__menu' : 'ui-toolbar__flat'" @keydown.esc="closeMenu">
          <summary v-if="compact" class="ui-list__btn">{{ text.viewMenu }}</summary>
          <div :class="compact ? 'ui-toolbar__menubody' : 'ui-toolbar__flat'">
            <template v-if="savedViews">
              <UiSavedViewsMenu :list="list" :pins="pins" :share-targets="shareTargets" />
              <button v-if="list.canResetToDefault.value" type="button" class="ui-list__btn" data-reset-default @click="list.resetToDefault()">
                {{ text.resetToDefault }}
              </button>
              <button v-if="share" type="button" class="ui-list__btn" data-copy-link @click="copyLink()">{{ text.copyLink }}</button>
              <span v-if="copied !== ''" data-copy-status aria-hidden="true">{{ copied }}</span>
            </template>
            <UiViewMenu v-if="compact && layout" :list="list" inline />
          </div>
        </component>
      </div>
    </div>

    <p v-if="list.sharedView.value !== null" class="ui-list__dropped" data-shared-view>
      {{ fmt(text.sharedView, { n: list.sharedView.value }) }}
    </p>

    <p v-if="list.refreshing.value || list.stale.value" class="ui-list__dropped" data-refresh-state>
      <span v-if="list.refreshing.value" data-refreshing aria-hidden="true">{{ text.refreshing }}</span>
      <template v-else>
        <span v-if="list.paused.value" data-paused>{{ text.paused }}</span>
        <span v-else data-stale>{{ text.stale }}</span>
        <button v-if="list.refresh" type="button" class="ui-list__btn" data-stale-refresh @click="list.refresh()">
          {{ list.paused.value ? text.retry : text.refresh }}
        </button>
      </template>
    </p>
    <span class="ui-list__sr" role="status" data-list-live>{{ announcement }}</span>

    <div class="ui-toolbar__extra"><UiListExport :list="list" /></div>

    <p v-if="list.activeView.value !== null && list.modified.value" class="ui-list__dropped" role="status" data-modified>
      <span data-modified-changes :title="changeText">{{ text.viewModified }}: {{ list.activeView.value }} ({{ changeText }})</span>
      <button v-if="!list.views.readOnly(list.activeView.value)" type="button" class="ui-list__btn" data-modified-update @click="list.updateActiveView()">{{ text.updateView }}</button>
      <button type="button" class="ui-list__btn" data-modified-revert @click="list.revertActiveView()">{{ text.revertView }}</button>
    </p>

    <p v-if="list.dropped.value" class="ui-list__dropped" role="status" data-dropped>
      {{ fmt(text.droppedFilters, { n: list.dropped.value.view, count: String(list.dropped.value.count) }) }}
      <button v-if="!list.views.readOnly(list.dropped.value.view)" type="button" class="ui-list__btn" data-dropped-update @click="list.updateDroppedView()">{{ text.updateView }}</button>
      <button type="button" class="ui-list__btn" data-dropped-dismiss @click="list.dismissDropped()">{{ text.dismiss }}</button>
    </p>

    <div class="ui-toolbar__extra">
      <div v-if="$slots.order || (layout && !compact)" class="ui-toolbar__display">
        <div v-if="$slots.order" class="ui-toolbar__group ui-toolbar__order" role="group" :aria-label="text.groupOrder" data-group="order">
          <span class="ui-toolbar__title" aria-hidden="true">{{ text.groupOrder }}</span>
          <slot name="order" />
        </div>

        <UiViewMenu v-if="layout && !compact" :list="list" />
      </div>
    </div>
  </div>

  <div v-if="list.selection.any.value" ref="bulkBar" class="ui-list__bulk" role="region" :aria-label="text.actions">
    <span aria-live="polite">
      {{ list.selection.allMatching ? fmt(text.allMatchingSelected, { n: list.selection.count(list.total.value) }) : fmt(text.selected, { n: list.selection.count(list.total.value) }) }}
    </span>
    <button v-if="offerAll" type="button" class="ui-list__btn" @click="list.selection.selectAllMatching()">
      {{ fmt(text.selectAllMatching, { total: list.total.value }) }}
    </button>
    <button
      v-for="action in list.definition.bulkActions ?? []"
      :key="action.key"
      type="button"
      class="ui-list__btn"
      :class="{ 'ui-list__btn--danger': action.destructive }"
      v-bind="held(list.changeBusy.value)"
      :data-bulk-action="action.key"
      @click="list.runBulk(action)"
    >
      {{ action.label }}
    </button>
    <span v-if="list.changeBusy.value" data-bulk-busy>{{ text.working }}</span>
    <button type="button" class="ui-list__btn" @click="list.selection.clear()">{{ text.clearSelection }}</button>
  </div>
</template>
