<script setup lang="ts" generic="R">
import "./pages/pages.css";
import { computed, useSlots } from "vue";

import type { ListColumn } from "./lists/listDefinition";
import type { List } from "./lists/useList";
import type { PageCrumb, PageDetailStatus, PageHeaderProps } from "./pages/pageHeader";
import PageFrame from "./pages/PageFrame.vue";
import type { Confirm } from "./shell/confirm";
import type { Pins } from "./shell/pins";
import { fmt, useListText } from "./lists/listText";
import UiPinToggle from "./UiPinToggle.vue";
import UiListPaging from "./UiListPaging.vue";
import UiListToolbar from "./UiListToolbar.vue";
import UiListView from "./UiListView.vue";
import UiRefreshButton from "./UiRefreshButton.vue";

/**
 * A list page. Give it the `list` of `useList` and it renders the whole page: `UiPageHeader`, `UiListToolbar`, a
 * `UiRefreshButton` (when `useList` got `refresh`), the rows (`UiListView`: table, cards and the other views), the
 * paging (`UiListPaging`) and every state (loading, empty, no results, error with a retry). `empty-text` is that state's sentence in the page's own words and `add-label` puts a
 * button into it (`add`; the header's `action` then steps back, so there is one main action), `confirm` is passed to the rows, and `row-click`, `open` and `retry` come from
 * them. A short list drops the search and filters with `no-toolbar` and the pager with `no-paging` (the refresh button
 * stays); `compact` folds the toolbar's views and layout groups into one "View" menu, and `search-submit` switches the
 * search box to Enter/button submit instead of debounced typing. A replacement slot that renders nothing shows the default again, so switch a part off with these props.
 * Saved views are on by themselves (this browser, or `useList`'s `viewsStore`). `pins` (from `usePins`) lets the user
 * pin a view, and with `pin` (the page's stored location, its menu entry id) the heading gets the page's pin button.
 * Replace a part with its slot: `header`, `before-toolbar` (between header and toolbar), `toolbar` ({ list }), `refresh` ({ list }), the default slot ({ list }, all
 * the rows and states), `paging` ({ list }), `after-list` (under the list in every state); or one piece of the rows: `cell`, `cell-<key>`, `row` (the `rows` layout, a phone's default), `card`, `row-actions` ({ row }, replaces
 * the buttons of the definition's `rowActions` in the table), `expand`, `map`, `calendar`, `view-<id>`, `loading`, `empty`, `no-results`, `error`, `forbidden`. `actions`
 * holds the page's own buttons beside the title; `link` and `footer` work as on the other templates.
 * Without `list` it is the layout alone: the default slot shows only when `status` is `ready`, `loading` shows a
 * skeleton, `empty` says nothing is there yet (`name` makes it "Start by adding {name}."; the toolbar stays so filters
 * can be changed) and `error` shows `error` text with a retry. A `status` given together with `list` wins over the
 * list's own states until it is `ready` (a page that first waits for something else).
 */
const props = defineProps<
  PageHeaderProps & {
    list?: List<R> | undefined;
    status?: Exclude<PageDetailStatus, "gone"> | undefined;
    error?: string | undefined;
    name?: string | undefined;
    addLabel?: string | undefined;
    emptyText?: string | undefined;
    confirm?: Confirm | undefined;
    noToolbar?: boolean | undefined;
    noPaging?: boolean | undefined;
    compact?: boolean | undefined;
    searchSubmit?: boolean | undefined;
    pins?: Pins | undefined;
    pin?: string | undefined;
  }
>();
const text = useListText();
const pagePinned = computed(() => props.pin !== undefined && props.pins?.isPinned(props.pin) === true);
const emit = defineEmits<{ navigate: [crumb: PageCrumb]; retry: []; action: []; add: []; rowClick: [row: R]; open: [row: R] }>();
defineSlots<
  {
    default?: (props: { list: List<R> | undefined }) => unknown;
    header?: () => unknown;
    "before-toolbar"?: () => unknown;
    actions?: () => unknown;
    meta?: () => unknown;
    footer?: () => unknown;
    link?: (props: { crumb: PageCrumb; href: string }) => unknown;
    toolbar?: (props: { list: List<R> | undefined }) => unknown;
    refresh?: (props: { list: List<R> }) => unknown;
    paging?: (props: { list: List<R> }) => unknown;
    "after-list"?: () => unknown;
    cell?: (props: { row: R; column: ListColumn<R> }) => unknown;
    row?: (props: { row: R }) => unknown;
    card?: (props: { row: R }) => unknown;
    "row-actions"?: (props: { row: R }) => unknown;
    expand?: (props: { row: R }) => unknown;
    map?: (props: MapSlot) => unknown;
    calendar?: (props: MapSlot) => unknown;
    loading?: () => unknown;
    empty?: () => unknown;
    "no-results"?: () => unknown;
    error?: () => unknown;
    forbidden?: () => unknown;
  } & Partial<Record<`view-${string}`, (props: MapSlot & { list: List<R> }) => unknown>> &
    Partial<Record<`cell-${string}`, (props: { row: R; column: ListColumn<R> }) => unknown>>
>();
interface MapSlot {
  rows: readonly R[];
  activeId: string | null;
  hoveredId: string | null;
  select: (id: string | null) => void;
  hover: (id: string | null) => void;
}

const slots = useSlots();
/** The app's `view-<id>` and `cell-<key>` slots; every other slot of the rows is forwarded by name.
 *  Functions, not `computed`: slots are not reactive, and one may appear after the first render. */
function views(): `view-${string}`[] {
  return Object.keys(slots).filter((slot): slot is `view-${string}` => slot.startsWith("view-"));
}
function cellSlots(): `cell-${string}`[] {
  return Object.keys(slots).filter((slot): slot is `cell-${string}` => slot.startsWith("cell-"));
}
const frame = computed(() => ({
  title: props.title,
  subtitle: props.subtitle,
  crumbs: props.crumbs,
  action: props.action,
  help: props.help,
  helpKey: props.helpKey,
  status: props.status ?? "ready",
  error: props.error,
  name: props.name,
  emptyText: props.emptyText,
}));
</script>

<template>
  <!-- The rows' own empty state already offers the button of `add-label`; the app's own `empty` slot replaces that button. -->
  <PageFrame v-bind="frame" :empty-action="list?.status.value === 'empty' && addLabel !== undefined && $slots.empty === undefined" @navigate="emit('navigate', $event)" @retry="emit('retry')" @action="emit('action')">
    <template v-if="$slots.header" #header><slot name="header" /></template>
    <template v-if="$slots['before-toolbar']" #before-toolbar><slot name="before-toolbar" /></template>
    <template v-if="$slots.meta" #meta><slot name="meta" /></template>
    <template v-if="$slots.actions || (pins !== undefined && pin !== undefined)" #actions>
      <slot name="actions" />
      <UiPinToggle
        v-if="pins !== undefined && pin !== undefined"
        :label="fmt(pagePinned ? text.unpinPage : text.pinPage, { n: title })"
        :pinned="pagePinned"
        :full="!pins.canPinMore.value"
        :full-text="pins.max === undefined ? '' : fmt(text.pinsFull, { n: pins.max })"
        :busy="pins.busy.value"
        @toggle="pins.toggle(pin)"
      />
    </template>
    <template v-if="$slots.footer" #footer><slot name="footer" /></template>
    <template v-if="$slots.link" #link="{ crumb, href }"><slot name="link" :crumb="crumb" :href="href" /></template>
    <template v-if="list === undefined && $slots.loading" #loading><slot name="loading" /></template>
    <template v-if="list === undefined && $slots.empty" #empty><slot name="empty" /></template>
    <template v-if="list === undefined && $slots.error" #error><slot name="error" /></template>
    <template v-if="$slots.forbidden" #forbidden><slot name="forbidden" /></template>
    <template v-if="$slots['after-list']" #after-body><slot name="after-list" /></template>
    <template v-if="list !== undefined || $slots.toolbar" #toolbar>
      <slot v-if="list === undefined" name="toolbar" :list="list" />
      <div v-else class="ui-page__listbar">
        <slot name="toolbar" :list="list"><UiListToolbar v-if="noToolbar !== true" :list="list" :pins="pins" :compact="compact" :search-submit="searchSubmit" /></slot>
        <slot name="refresh" :list="list">
          <UiRefreshButton
            v-if="list.refresh !== undefined"
            :storage-key="list.definition.id"
            :loading="list.refreshing.value"
            :updated-at="list.updatedAt.value"
            :model-value="list.autoRefresh.value"
            @update:model-value="list.autoRefresh.value = $event"
            @refresh="list.refresh?.()"
          />
        </slot>
      </div>
    </template>
    <slot :list="list">
      <UiListView v-if="list !== undefined" :list="list" :label="title" :add-label="addLabel" :empty-text="emptyText" :confirm="confirm" @row-click="emit('rowClick', $event)" @open="emit('open', $event)" @retry="emit('retry')" @add="emit('add')">
        <template v-if="$slots.cell" #cell="{ row, column }"><slot name="cell" :row="row" :column="column" /></template>
        <template v-for="cellSlot in cellSlots()" :key="cellSlot" #[cellSlot]="scope"><slot :name="cellSlot" v-bind="scope" /></template>
        <template v-if="$slots.row" #row="{ row }"><slot name="row" :row="row" /></template>
        <template v-if="$slots.card" #card="{ row }"><slot name="card" :row="row" /></template>
        <template v-if="$slots.expand" #expand="{ row }"><slot name="expand" :row="row" /></template>
        <template v-if="$slots.map" #map="scope"><slot name="map" v-bind="scope" /></template>
        <template v-if="$slots.calendar" #calendar="scope"><slot name="calendar" v-bind="scope" /></template>
        <template v-for="view in views()" :key="view" #[view]="scope"><slot :name="view" v-bind="scope" /></template>
        <template v-if="$slots.loading" #loading><slot name="loading" /></template>
        <template v-if="$slots.empty" #empty><slot name="empty" /></template>
        <template v-if="$slots['no-results']" #no-results><slot name="no-results" /></template>
        <template v-if="$slots.error" #error><slot name="error" /></template>
        <template v-if="$slots['row-actions']" #actions="{ row }"><slot name="row-actions" :row="row" /></template>
      </UiListView>
    </slot>
    <slot v-if="list !== undefined && noPaging !== true && list.status.value === 'ready'" name="paging" :list="list"><UiListPaging :list="list" /></slot>
  </PageFrame>
</template>
