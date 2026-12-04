import { reactive, watch } from "vue";

import type { ColumnPin, ListDefinition } from "./listDefinition";
import { readJson, removeJson, writeJson, type KeyValueStorage } from "./storage";

const KEY_PREFIX = "ui.list.prefs.v1.";

export type Density = "comfortable" | "compact";
/**
 * `map` is a compact list beside a map, `table+map` a table beside it (need `definition.map`); `calendar` is the
 * consumer's calendar alone, `list+calendar` a compact list beside it (need `definition.calendar`). A fixed set of hybrids.
 */
export type BuiltinViewMode = "table" | "cards" | "board" | "map" | "table+map" | "calendar" | "list+calendar";
/** A built-in layout, or the `id` of one of the app's `definition.views` (`string & {}` keeps the built-ins suggested). */
export type ViewMode = BuiltinViewMode | (string & {});

export interface ListPrefs {
  density: Density;
  view: ViewMode;
  /** Keys of hidden columns. */
  hidden: string[];
  /** Column keys in the order the user chose; keys it lacks follow in the definition's order. */
  order: string[];
  /** Column key -> width in px the user set; a column without an entry is sized by its content. */
  widths: Record<string, number>;
  /** Column key -> pin the user chose in a sticky table; a column without an entry keeps its `stick`. */
  pins: Record<string, ColumnPin>;
  /** Row height preset of the table (`table.rowHeights`). */
  rowHeight: RowHeight;
  /** Card size of the cards layout (a layout that declares `cardSize` in `definition.layouts`). */
  cardSize: CardSize;
  /** Rows per page the user chose from `definition.pageSizes`; null keeps `definition.pageSize`. */
  pageSize: number | null;
  /** Numbered pages, or "Load more" under the rows (`definition.loadMore`). */
  paging: PagingMode;
  /**
   * Keys of the filters the filters panel shows, in order; null shows every filter of the definition. A filter that
   * holds a value shows anyway (`shownFilterKeys`).
   */
  filters: string[] | null;
  /** Seconds between automatic refreshes the user chose; null leaves it to the app's `autoRefresh` option. */
  autoRefresh: number | null;
}

/** A usable auto-refresh interval (finite, 0 or more, whole seconds), else null: stores may hold anything. */
export function cleanAutoRefresh(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.round(value) : null;
}

/**
 * The filter keys the filters panel shows, in order: the chosen ones (every filter when `chosen` is null), then any
 * other filter that holds a value, in the definition's order, so a hidden filter never narrows the rows unseen.
 */
export function shownFilterKeys<R>(
  definition: ListDefinition<R>,
  chosen: readonly string[] | null,
  values: { filters: Readonly<Record<string, readonly string[]>>; exclude?: Readonly<Record<string, readonly string[]>> | undefined },
): string[] {
  const all = (definition.filters ?? []).map((filter) => filter.key);
  if (chosen === null) return all;
  const holds = (key: string): boolean => (values.filters[key]?.length ?? 0) > 0 || (values.exclude?.[key]?.length ?? 0) > 0;
  const shown = chosen.filter((key) => all.includes(key));
  return [...shown, ...all.filter((key) => !shown.includes(key) && holds(key))];
}

/** The usable keys of a stored or saved filter list: known filters, each once; null when it is not a list. */
export function cleanFilterKeys<R>(definition: ListDefinition<R>, keys: unknown): string[] | null {
  if (!Array.isArray(keys)) return null;
  const known = new Set((definition.filters ?? []).map((filter) => filter.key));
  return [...new Set(keys.filter((key): key is string => typeof key === "string" && known.has(key)))];
}

/** `compact` keeps each cell on one line, `relaxed` adds space; `normal` is the table as it was. */
export type RowHeight = "compact" | "normal" | "relaxed";
export type PagingMode = "pages" | "more";
/** How wide a card is in the cards layout; `medium` is the cards as they were. */
export type CardSize = "small" | "medium" | "large";
/** The card sizes in menu order. */
export const CARD_SIZES: readonly CardSize[] = ["small", "medium", "large"];
/** The row heights in menu order. */
export const ROW_HEIGHTS: readonly RowHeight[] = ["compact", "normal", "relaxed"];
/** The column pins in menu order. */
export const PINS: readonly ColumnPin[] = ["none", "start", "end"];

/** The usable entries of a stored pin map: known columns and one of start, end, none. */
export function cleanPins(pins: unknown, known: ReadonlySet<string>): Record<string, ColumnPin> {
  const clean: Record<string, ColumnPin> = {};
  if (typeof pins !== "object" || pins === null) return clean;
  for (const [key, value] of Object.entries(pins)) {
    const pin = PINS.find((candidate) => candidate === value);
    if (known.has(key) && pin !== undefined) clean[key] = pin;
  }
  return clean;
}

/** A stored page size, kept only when the definition still offers it. */
function cleanPageSize<R>(definition: ListDefinition<R>, value: unknown): number | null {
  return (definition.pageSizes ?? []).find((size) => size === value) ?? null;
}

export const MIN_COLUMN_WIDTH = 60;
export const MAX_COLUMN_WIDTH = 600;

/** The usable entries of a stored or saved width map: known columns, finite numbers inside the limits, whole px. */
export function cleanWidths(widths: unknown, known: ReadonlySet<string>): Record<string, number> {
  const clean: Record<string, number> = {};
  if (typeof widths !== "object" || widths === null) return clean;
  for (const [key, value] of Object.entries(widths)) {
    if (known.has(key) && typeof value === "number" && Number.isFinite(value)) {
      clean[key] = Math.min(MAX_COLUMN_WIDTH, Math.max(MIN_COLUMN_WIDTH, Math.round(value)));
    }
  }
  return clean;
}

const DENSITIES: readonly Density[] = ["comfortable", "compact"];
const VIEWS: readonly BuiltinViewMode[] = ["table", "cards", "board", "map", "table+map", "calendar", "list+calendar"];

/** Is `view` one of the built-in layouts (as opposed to an app view from `definition.views`)? */
export function isBuiltinView(view: unknown): view is BuiltinViewMode {
  return VIEWS.some((candidate) => candidate === view);
}

/**
 * Can this list show `view`? The map views need `definition.map`, the calendar views `definition.calendar`, an app
 * view an entry of `definition.views` with that id.
 */
export function viewAllowed<R>(definition: ListDefinition<R>, view: unknown): view is ViewMode {
  const known = VIEWS.find((candidate) => candidate === view);
  if (known === "map" || known === "table+map") return definition.map === true;
  if (known === "calendar" || known === "list+calendar") return definition.calendar === true;
  if (known !== undefined) return true;
  return typeof view === "string" && (definition.views ?? []).some((option) => option.id === view);
}

/** An app view the definition marks `pane: true`: the table with the view's slot beside it. */
export function isPaneView<R>(definition: ListDefinition<R>, view: unknown): boolean {
  return !isBuiltinView(view) && (definition.views ?? []).some((option) => option.id === view && option.pane === true);
}

/** The layout of a list nobody chose one for: `definition.urlView.default` of the window width when it can show it, else `table`. */
export function firstView<R>(definition: ListDefinition<R>): ViewMode {
  const pick = definition.urlView?.default;
  const width = typeof globalThis.innerWidth === "number" ? globalThis.innerWidth : 1024;
  const chosen = pick === undefined ? undefined : pick(width);
  return viewAllowed(definition, chosen) ? chosen : "table";
}

/** The app views of a list that can be chosen: ids taken by a built-in layout are left out. */
export function appViews<R>(definition: ListDefinition<R>): NonNullable<ListDefinition<R>["views"]> {
  return (definition.views ?? []).filter((option) => !isBuiltinView(option.id));
}

/** The preferences of a list nobody has changed: comfortable, `firstView` (table), the definition's hidden columns. */
export function defaultPrefs<R>(definition: ListDefinition<R>): ListPrefs {
  return {
    density: "comfortable",
    view: firstView(definition),
    hidden: definition.columns.filter((column) => column.visible === false && column.pinned !== true).map((column) => column.key),
    order: [],
    widths: {},
    pins: {},
    rowHeight: "normal",
    cardSize: "medium",
    pageSize: null,
    paging: "pages",
    filters: null,
    autoRefresh: null,
  };
}

/** Put the defaults back; the stored copy is forgotten by the watch of `useListPrefs`. */
export function resetPrefs<R>(definition: ListDefinition<R>, prefs: ListPrefs): void {
  Object.assign(prefs, defaultPrefs(definition));
}

const plainPrefs = (prefs: ListPrefs): ListPrefs => ({
  density: prefs.density,
  view: prefs.view,
  hidden: prefs.hidden,
  order: prefs.order,
  widths: prefs.widths,
  pins: prefs.pins,
  rowHeight: prefs.rowHeight,
  cardSize: prefs.cardSize,
  pageSize: prefs.pageSize,
  paging: prefs.paging,
  filters: prefs.filters,
  autoRefresh: prefs.autoRefresh,
});

/** True when the preferences are the defaults. */
export function prefsAreDefault<R>(definition: ListDefinition<R>, prefs: ListPrefs): boolean {
  return JSON.stringify(plainPrefs(prefs)) === JSON.stringify(defaultPrefs(definition));
}

/**
 * Where a list's last layout state (`ListPrefs`) lives. The default keeps it in this browser; an app that wants it per
 * user (the same on every device) passes its own store. Both calls are synchronous, like `SavedViewsStore`: the app
 * fills its store from its own cache before it mounts the list and syncs it with the server in the background. A
 * store may throw; the list then starts from the defaults or simply does not remember, and keeps working.
 */
export interface ListPrefsStore {
  /** The stored prefs of list `id`, or undefined. Anything unusable in them is ignored. */
  read: (id: string) => Partial<ListPrefs> | undefined;
  /** Remember the prefs of list `id`; null forgets them (they are back at the defaults, e.g. after "Reset to default"). */
  write: (id: string, prefs: ListPrefs | null) => void;
}

type PrefsStorage = KeyValueStorage & Partial<Pick<Storage, "removeItem">>;

/** The default store: this browser's localStorage (or the given storage), never throwing. */
export function browserListPrefsStore(storage?: PrefsStorage): ListPrefsStore {
  return {
    read: (id) => readJson(KEY_PREFIX + id, storage) as Partial<ListPrefs> | undefined, // reason: validated field by field by useListPrefs
    write(id, prefs) {
      if (prefs === null) removeJson(KEY_PREFIX + id, storage);
      else writeJson(KEY_PREFIX + id, prefs, storage);
    },
  };
}

function safeRead(store: ListPrefsStore, id: string): Partial<ListPrefs> | undefined {
  try {
    const stored = store.read(id);
    return typeof stored === "object" && stored !== null ? stored : undefined;
  } catch {
    return undefined;
  }
}

function safeWrite(store: ListPrefsStore, id: string, prefs: ListPrefs | null): void {
  try {
    store.write(id, prefs);
  } catch {
    // Not remembered; the list still works.
  }
}

/**
 * Density, view mode and the column chooser for one list, remembered in this browser or in the given `ListPrefsStore`.
 * Only a change is remembered: back at the defaults (for example after "Reset to default") the stored copy is removed.
 */
export function useListPrefs<R>(definition: ListDefinition<R>, storageOrStore?: PrefsStorage | ListPrefsStore): ListPrefs {
  const store = storageOrStore !== undefined && "read" in storageOrStore ? storageOrStore : browserListPrefsStore(storageOrStore);
  const known = new Set(definition.columns.map((column) => column.key));
  const pinned = new Set(definition.columns.filter((column) => column.pinned === true).map((column) => column.key));
  const stored = safeRead(store, definition.id);
  const storedView = stored?.view;
  const prefs = reactive<ListPrefs>({
    density: DENSITIES.find((density) => density === stored?.density) ?? "comfortable",
    view: viewAllowed(definition, storedView) ? storedView : firstView(definition),
    hidden: Array.isArray(stored?.hidden)
      ? stored.hidden.filter((column) => known.has(column) && !pinned.has(column))
      : definition.columns.filter((column) => column.visible === false && column.pinned !== true).map((column) => column.key),
    order: Array.isArray(stored?.order) ? stored.order.filter((column) => known.has(column)) : [],
    widths: cleanWidths(stored?.widths, known),
    pins: cleanPins(stored?.pins, known),
    rowHeight: ROW_HEIGHTS.find((height) => height === stored?.rowHeight) ?? "normal",
    cardSize: CARD_SIZES.find((size) => size === stored?.cardSize) ?? "medium",
    pageSize: cleanPageSize(definition, stored?.pageSize),
    paging: stored?.paging === "more" && definition.loadMore === true ? "more" : "pages",
    filters: cleanFilterKeys(definition, stored?.filters),
    autoRefresh: cleanAutoRefresh(stored?.autoRefresh),
  });
  watch(
    prefs,
    () => {
      // A plain-data copy: the store must not keep the reactive arrays and maps.
      safeWrite(store, definition.id, prefsAreDefault(definition, prefs) ? null : (JSON.parse(JSON.stringify(plainPrefs(prefs))) as ListPrefs)); // reason: JSON copy of a ListPrefs
    },
    { deep: true },
  );
  return prefs;
}
