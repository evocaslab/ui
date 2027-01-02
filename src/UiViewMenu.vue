<script setup lang="ts" generic="R">
import { held } from "./shell/keepFocus";
import "./lists/lists.css";
import { nextTick, computed, onBeforeUnmount, onMounted, ref } from "vue";

import { columnLabel } from "./lists/listDefinition";
import { isNamedSort } from "./lists/listQuery";
import { fmt, useListText } from "./lists/listText";
import { layoutOptions, type ListLayout, type ListLayoutOption } from "./lists/listLayouts";
import { closeOnEscape } from "./lists/panelAlign";
import { appViews, CARD_SIZES, isBuiltinView, isPaneView, MAX_COLUMN_WIDTH, MIN_COLUMN_WIDTH, PINS, ROW_HEIGHTS, viewAllowed } from "./lists/listPrefs";
import { orderedColumns } from "./lists/useList";
import type { List } from "./lists/useList";
import UiHelpHint from "./UiHelpHint.vue";

/**
 * The layout switch (table, cards, board, then the app's `definition.views`) and the options of the current layout (density; the column chooser for a
 * table; a sort control in card layouts, and in every layout with `definition.sorts` (named orders first, then columns); the row height with `definition.table.rowHeights`; "Group by" with `definition.groupBy` in the table and cards; a pin choice per column with `definition.table.sticky`) as two labelled groups. From 820 px they sit on one line; below it they fold into one "View" menu.
 * The pressed layout is `list.view` and a click calls `list.setView`, so with `definition.urlView` it is written to the URL too.
 * With a layout registry (`definition.layouts`) the layout group shows one button per registered layout, and the
 * options group only the settings the current layout declares (table: columns, density; cards: card size; see
 * `ListLayoutOption`), each still needing what its definition key asks for.
 * `UiListToolbar` includes it; it also stands alone. When the chosen order has a `help` (a named sort's or a column's),
 * an info button (`UiHelpHint`) after the sort control shows it.
 * A list with one layout has no layout group, only the options. With `inline` the groups are not folded into a menu
 * of their own at any width (for a panel that is already a menu, like the compact `UiListToolbar`).
 * Slots, empty by default: `summary-icon` (before "View") and `extra` (after the groups, e.g. a saved-views menu).
 */
const props = defineProps<{ list: List<R>; inline?: boolean }>();
const slots = defineSlots<{ "summary-icon"?: () => unknown; extra?: () => unknown }>();
const text = useListText();

// Under this width the groups are a menu (keep in step with lists.css).
const WIDE = "(min-width: 820px)";
const media = typeof globalThis.matchMedia === "function" ? globalThis.matchMedia(WIDE) : undefined;
const wide = ref(media?.matches ?? true);
const onMedia = (): void => {
  wide.value = media?.matches ?? true;
};
onMounted(() => media?.addEventListener("change", onMedia));
onBeforeUnmount(() => media?.removeEventListener("change", onMedia));

const customViews = computed(() => appViews(props.list.definition));
// The layout registry, when the definition has one: the layouts this list can show, and what the current one declares.
const registry = computed(() => (props.list.definition.layouts ?? []).filter((layout) => viewAllowed(props.list.definition, layout.id)));
const declared = computed(() => (props.list.definition.layouts === undefined ? null : layoutOptions(props.list.definition.layouts, props.list.view.value)));
/** With a registry: does the current layout declare `option`; without one: the fixed rule `legacy`. */
function allows(option: ListLayoutOption, legacy: boolean): boolean {
  return declared.value === null ? legacy : declared.value.has(option);
}
const BUILTIN_LABELS = {
  table: "viewTable",
  cards: "viewCards",
  board: "viewBoard",
  map: "viewMap",
  "table+map": "viewTableMap",
  calendar: "viewCalendar",
  "list+calendar": "viewListCalendar",
} as const;
/** A registered layout's button text: its own label, else the built-in's translated name, else the app view's label. */
function layoutLabel(layout: ListLayout): string {
  if (layout.label !== undefined) return layout.label;
  if (isBuiltinView(layout.id)) return text[BUILTIN_LABELS[layout.id]];
  return customViews.value.find((option) => option.id === layout.id)?.label ?? layout.id;
}
const CARD_SIZE_LABELS = { small: "cardSizeSmall", medium: "cardSizeMedium", large: "cardSizeLarge" } as const;
const hideable = computed(() => orderedColumns(props.list.definition, props.list.prefs.order).filter((column) => column.pinned !== true));
// A pane view (`views[].pane`) shows the table too, so it keeps the table's options.
const isTable = computed(() => ["table", "table+map"].includes(props.list.view.value) || isPaneView(props.list.definition, props.list.view.value));
const showColumns = computed(() => allows("columns", isTable.value) && hideable.value.length > 0);
const showDensity = computed(() => allows("density", props.list.view.value !== "board"));
const showCardSize = computed(() => allows("cardSize", false));
// Cards, maps and calendars have no column headers to click, so they get a sort field and direction control.
const sortFields = computed(() => props.list.definition.columns.filter((column) => column.sortable === true));
const CARD_VIEWS = new Set(["cards", "map", "list+calendar"]);
// Named orders (`definition.sorts`) have no header, so with them the control shows in every layout.
const namedSorts = computed(() => props.list.definition.sorts ?? []);
// A table shown as cards (a narrow box, `list.narrow`) has no headers to click either.
const shownAsCards = computed(() => props.list.view.value === "table" && props.list.narrow.value && props.list.definition.phoneCards !== false);
const showSort = computed(() => namedSorts.value.length > 0 || ((shownAsCards.value || allows("sort", CARD_VIEWS.has(props.list.view.value))) && sortFields.value.length > 0));
const sortIsNamed = computed(() => isNamedSort(props.list.definition, props.list.query.sort?.key));
/** The chosen order's description (a named sort's or a column's `help`): an info button after the sort control. */
const sortHelp = computed(() => {
  const key = props.list.query.sort?.key;
  if (key === undefined) return undefined;
  const choice = namedSorts.value.find((named) => named.key === key) ?? sortFields.value.find((column) => column.key === key);
  return choice?.help === undefined || choice.help === "" ? undefined : { label: columnLabel(choice), help: choice.help };
});
const showRowHeight = computed(() => allows("rowHeight", isTable.value) && props.list.definition.table?.rowHeights === true);
const showPins = computed(() => props.list.definition.table?.sticky === true);
const ROW_HEIGHT_LABELS = { compact: "rowHeightCompact", normal: "rowHeightNormal", relaxed: "rowHeightRelaxed" } as const;
const PIN_LABELS = { none: "pinNone", start: "pinStart", end: "pinEnd" } as const;
const groupFields = computed(() => (props.list.definition.groupBy ?? []).flatMap((key) => props.list.definition.columns.filter((column) => column.key === key)));
const showGroup = computed(() => groupFields.value.length > 0 && allows("groupBy", isTable.value || props.list.view.value === "cards"));
const hasOptions = computed(() => showColumns.value || showDensity.value || showCardSize.value || showSort.value || showRowHeight.value || showGroup.value);
// Without a registry table and cards are always both there, so only a registry can leave nothing to switch.
const showSwitch = computed(() => props.list.definition.layouts === undefined || registry.value.length > 1);

function setGroup(event: Event): void {
  const key = (event.target as HTMLSelectElement).value; // reason: the handler is bound to a <select>
  props.list.query.group = key === "" ? undefined : key;
}

function setCardSize(event: Event): void {
  const value = (event.target as HTMLSelectElement).value; // reason: the handler is bound to a <select>
  const size = CARD_SIZES.find((candidate) => candidate === value);
  if (size !== undefined) props.list.prefs.cardSize = size;
}

function setRowHeight(event: Event): void {
  const value = (event.target as HTMLSelectElement).value; // reason: the handler is bound to a <select>
  const height = ROW_HEIGHTS.find((candidate) => candidate === value);
  if (height !== undefined) props.list.prefs.rowHeight = height;
}
/** The user's pin wins over the column's `stick`; "Not pinned" is stored too, so it can unpin a `stick` column. */
function setPin(key: string, event: Event): void {
  const value = (event.target as HTMLSelectElement).value; // reason: the handler is bound to a <select>
  const pin = PINS.find((candidate) => candidate === value);
  if (pin !== undefined) props.list.prefs.pins = { ...props.list.prefs.pins, [key]: pin };
}

function sortField(event: Event): void {
  const key = (event.target as HTMLSelectElement).value; // reason: the handler is bound to a <select>
  const query = props.list.query;
  // A named order is always `asc` (its direction is the server's); a column keeps the current direction.
  const direction = isNamedSort(props.list.definition, key) ? "asc" : (query.sort?.direction ?? "asc");
  query.sort = key === "" ? null : { key, direction };
  query.then = undefined;
}
function flipSort(): void {
  const sort = props.list.query.sort;
  if (sort !== null) props.list.query.sort = { key: sort.key, direction: sort.direction === "asc" ? "desc" : "asc" };
}

function toggleColumn(key: string): void {
  const prefs = props.list.prefs;
  prefs.hidden = prefs.hidden.includes(key) ? prefs.hidden.filter((hidden) => hidden !== key) : [...prefs.hidden, key];
}
async function move(key: string, delta: number): Promise<void> {
  const keys = hideable.value.map((column) => column.key);
  const at = keys.indexOf(key);
  const to = at + delta;
  if (at < 0 || to < 0 || to >= keys.length) return;
  keys.splice(to, 0, ...keys.splice(at, 1));
  const pressed = document.activeElement;
  props.list.prefs.order = keys;
  // A row that moves up is re-inserted, which blurs its button.
  await nextTick();
  if (pressed instanceof HTMLElement && pressed.isConnected) pressed.focus();
}
/** An empty or out-of-range box clears the width (the column goes back to its content size). */
function setWidth(key: string, event: Event): void {
  const raw = (event.target as HTMLInputElement).value; // reason: the handler is bound to a number input
  const value = Number(raw);
  const { [key]: _old, ...rest } = props.list.prefs.widths;
  props.list.prefs.widths = raw.trim() === "" || !Number.isFinite(value) ? rest : { ...rest, [key]: Math.min(MAX_COLUMN_WIDTH, Math.max(MIN_COLUMN_WIDTH, Math.round(value))) };
}
</script>

<template>
  <component
    :is="inline ? 'div' : 'details'"
    v-if="showSwitch || hasOptions || slots.extra"
    class="ui-viewmenu"
    :class="{ 'ui-viewmenu--inline': inline }"
    :open="!inline && wide ? true : undefined"
    data-testid="view-menu"
  >
    <summary v-if="!inline" class="ui-list__btn"><slot name="summary-icon" />{{ text.viewMenu }}</summary>
    <div class="ui-viewmenu__body">
      <div v-if="showSwitch" class="ui-toolbar__group" role="group" :aria-label="text.groupLayout" data-group="layout">
        <span class="ui-toolbar__title" aria-hidden="true">{{ text.groupLayout }}</span>
        <template v-if="list.definition.layouts">
          <button
            v-for="layout in registry"
            :key="layout.id"
            type="button"
            class="ui-list__btn"
            :data-layout="layout.id"
            :aria-pressed="list.view.value === layout.id"
            @click="list.setView(layout.id)"
          >
            <span v-if="layout.icon" aria-hidden="true">{{ layout.icon }}{{ " " }}</span>{{ layoutLabel(layout) }}
          </button>
        </template>
        <template v-else>
        <button type="button" class="ui-list__btn" :aria-pressed="list.view.value === 'table'" @click="list.setView('table')">{{ text.viewTable }}</button>
        <button type="button" class="ui-list__btn" :aria-pressed="list.view.value === 'cards'" @click="list.setView('cards')">{{ text.viewCards }}</button>
        <button v-if="list.definition.boardBy" type="button" class="ui-list__btn" :aria-pressed="list.view.value === 'board'" @click="list.setView('board')">
          {{ text.viewBoard }}
        </button>
        <button v-if="list.definition.map" type="button" class="ui-list__btn" :aria-pressed="list.view.value === 'map'" @click="list.setView('map')">{{ text.viewMap }}</button>
        <button v-if="list.definition.map" type="button" class="ui-list__btn" :aria-pressed="list.view.value === 'table+map'" @click="list.setView('table+map')">{{ text.viewTableMap }}</button>
        <button v-if="list.definition.calendar" type="button" class="ui-list__btn" :aria-pressed="list.view.value === 'calendar'" @click="list.setView('calendar')">{{ text.viewCalendar }}</button>
        <button v-if="list.definition.calendar" type="button" class="ui-list__btn" :aria-pressed="list.view.value === 'list+calendar'" @click="list.setView('list+calendar')">
          {{ text.viewListCalendar }}
        </button>
        <button
          v-for="option in customViews"
          :key="option.id"
          type="button"
          class="ui-list__btn"
          :data-view="option.id"
          :aria-pressed="list.view.value === option.id"
          @click="list.setView(option.id)"
        >
          <span v-if="option.icon" aria-hidden="true">{{ option.icon }}{{ " " }}</span>{{ option.label }}
        </button>
        </template>
      </div>
      <div v-if="hasOptions" class="ui-toolbar__group" role="group" :aria-label="text.groupLayoutOptions" data-group="options">
        <span class="ui-toolbar__title" aria-hidden="true">{{ text.groupLayoutOptions }}</span>
        <button
          v-if="showDensity"
          type="button"
          class="ui-list__btn"
          :aria-pressed="list.prefs.density === 'compact'"
          @click="list.prefs.density = list.prefs.density === 'compact' ? 'comfortable' : 'compact'"
        >
          {{ text.density }}: {{ list.prefs.density === "compact" ? text.compact : text.comfortable }}
        </button>
        <select v-if="showCardSize" class="ui-list__btn" data-card-size :aria-label="text.cardSize" :title="text.cardSize" :value="list.prefs.cardSize" @change="setCardSize">
          <option v-for="size in CARD_SIZES" :key="size" :value="size">{{ text.cardSize }}: {{ text[CARD_SIZE_LABELS[size]] }}</option>
        </select>
        <select v-if="showRowHeight" class="ui-list__btn" data-row-height :aria-label="text.rowHeight" :title="text.rowHeight" :value="list.prefs.rowHeight" @change="setRowHeight">
          <option v-for="height in ROW_HEIGHTS" :key="height" :value="height">{{ text.rowHeight }}: {{ text[ROW_HEIGHT_LABELS[height]] }}</option>
        </select>
        <select v-if="showGroup" class="ui-list__btn" data-group-by :aria-label="text.groupBy" :title="text.groupBy" :value="list.query.group ?? ''" @change="setGroup">
          <option value="">{{ text.groupBy }}: {{ text.groupNone }}</option>
          <option v-for="column in groupFields" :key="column.key" :value="column.key">{{ text.groupBy }}: {{ columnLabel(column) }}</option>
        </select>
        <span v-if="showSort" class="ui-viewmenu__sort" data-sort-menu>
          <select class="ui-list__btn" :aria-label="text.sortBy" :value="list.query.sort?.key ?? ''" @change="sortField">
            <option value="">{{ text.sortBy }}</option>
            <option v-for="named in namedSorts" :key="named.key" :value="named.key" data-named-sort>{{ named.label }}</option>
            <option v-for="column in sortFields" :key="column.key" :value="column.key">{{ columnLabel(column) }}</option>
          </select>
          <button
            v-if="list.query.sort !== null && !sortIsNamed"
            type="button"
            class="ui-list__btn"
            data-sort-flip
            :title="fmt(list.query.sort.direction === 'asc' ? text.sortFlipToDesc : text.sortFlipToAsc, { n: list.query.sort.key })"
            @click="flipSort"
          >
            <span aria-hidden="true">{{ list.query.sort.direction === "asc" ? "↑" : "↓" }}</span>
            <span class="ui-list__sr">{{ list.query.sort.direction === "asc" ? text.sortAscending : text.sortDescending }}</span>
          </button>
          <UiHelpHint v-if="sortHelp !== undefined" :text="sortHelp.help" :about="sortHelp.label" data-sort-help />
        </span>
        <details v-if="showColumns" class="ui-list__pop" @keydown.esc="closeOnEscape">
          <summary class="ui-list__btn">{{ text.columns }}</summary>
          <div>
            <div v-for="(column, at) in hideable" :key="column.key" class="ui-viewmenu__column">
              <label>
                <input type="checkbox" :checked="!list.prefs.hidden.includes(column.key)" @change="toggleColumn(column.key)" />
                {{ columnLabel(column) }}
              </label>
              <input
                type="number"
                class="ui-viewmenu__width"
                data-column-width
                inputmode="numeric"
                :min="MIN_COLUMN_WIDTH"
                :max="MAX_COLUMN_WIDTH"
                step="10"
                placeholder="auto"
                :value="list.prefs.widths[column.key] ?? ''"
                :aria-label="fmt(text.columnWidth, { n: columnLabel(column) })"
                @change="setWidth(column.key, $event)"
              />
              <select
                v-if="showPins"
                class="ui-list__btn"
                data-column-pin
                :aria-label="fmt(text.pinColumn, { n: columnLabel(column) })"
                :value="list.pinOf(column.key)"
                @change="setPin(column.key, $event)"
              >
                <option v-for="pin in PINS" :key="pin" :value="pin">{{ text[PIN_LABELS[pin]] }}</option>
              </select>
              <button
                type="button"
                class="ui-list__btn"
                data-column-up
                v-bind="held(at === 0)"
                :aria-label="fmt(text.moveColumnUp, { n: columnLabel(column) })"
                :title="fmt(text.moveColumnUp, { n: columnLabel(column) })"
                @click="move(column.key, -1)"
              >
                ↑
              </button>
              <button
                type="button"
                class="ui-list__btn"
                data-column-down
                v-bind="held(at === hideable.length - 1)"
                :aria-label="fmt(text.moveColumnDown, { n: columnLabel(column) })"
                :title="fmt(text.moveColumnDown, { n: columnLabel(column) })"
                @click="move(column.key, 1)"
              >
                ↓
              </button>
            </div>
          </div>
        </details>
      </div>
      <slot name="extra" />
    </div>
  </component>
</template>
