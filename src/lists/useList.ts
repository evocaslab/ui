import { computed, isRef, ref, watch, watchPostEffect, type ComputedRef, type Ref } from "vue";
import { useRoute } from "vue-router";

import type { ColumnPin, ListDefinition, ListFilter, ListQuery, QuickFilter, RowAction } from "./listDefinition";
import { loadFilterOptions } from "./filterOptions";
import { activeFilters, isListUrlKey, isNamedSort, listUrlKey, queryFromUrl, queryToUrl, emptyQuery, type ActiveFilter } from "./listQuery";
import { listKeyAction, type ListKeyAction } from "./listKeys";
import { shownFilterKeys, useListPrefs, viewAllowed, type ListPrefs, type ListPrefsStore, type ViewMode } from "./listPrefs";
import { OPEN_VIEW_KEY, SHARED_VIEW_KEY, useListViews, type DroppedNotice, type ViewChange } from "./listViews";
import type { SavedViews, SavedViewsStore } from "./savedViews";
import { createSelection, hasSelection, type ListSelection } from "./selection";
import { pageCount } from "./paging";
import type { FacetCounts } from "./facets";
import { useListRefresh, type ListRefresh } from "./listRefresh";
import { useListText } from "./listText";
import type { ExportAdapter, ExportJobsStore } from "./exportJobs";
import { createListExport, type ListExport, type ListExportContext } from "./listExport";
import { createListChanges, type ListChanges } from "./listChanges";
import { useUrlState } from "./useUrlState";

/** What the app's data layer gives the engine: the shown rows, how many match, and the request state. */
export interface ListSource<R> {
  rows: Ref<readonly R[]>;
  /**
   * Rows matching the query over all pages. Optional when cursor paging with `hasMore`; without it, export needs
   * `exportAdapter` (only the server can count).
   */
  total?: Ref<number>;
  /** Cursor paging: true while another page exists after the shown rows (used when `total` is absent or in "Load more" mode). */
  hasMore?: Ref<boolean>;
  loading?: Ref<boolean>;
  error?: Ref<unknown>;
  /**
   * Counts for `facet` filters: filter key -> option value -> rows, counted by the server within the other active
   * filters (the engine never counts paged rows). Client-side rows can use `facetCounts`.
   */
  facets?: Ref<FacetCounts>;
  /**
   * Counts for the quick filters: quick filter key -> rows, counted by the server within the other active filters.
   * Client-side rows can use `quickFilterCounts`.
   */
  quickCounts?: Ref<Record<string, number>>;
  /** Every row matching a query, not just the page; the toolbar offers "Export CSV" when it is set. */
  fetchAll?: (query: ListQuery) => Promise<readonly R[]>;
  /**
   * One page of a query (`query.page`, `definition.pageSize` rows): the export pages through it with the query frozen
   * at the click, with progress and cancel. Preferred over `fetchAll` when both are given.
   */
  fetchPage?: (query: ListQuery) => Promise<readonly R[]>;
}

export interface UseListOptions<R> {
  /** Enter on the focused row. */
  onOpen?: (row: R) => void;
  /** `/` was pressed: focus your search box. */
  onSearch?: () => void;
  /** Where saved views and the default view live; the browser's localStorage when absent. */
  viewsStore?: SavedViewsStore;
  /**
   * Where the list's last layout state lives (`ListPrefs`: view, columns, widths, pins, density, row height, paging):
   * per user when the app passes a store backed by its server; this browser's localStorage when absent. The query
   * (search, filters, sort) is not part of it: it stays in the URL, and a visit without URL keys opens the default view.
   */
  prefsStore?: ListPrefsStore;
  /** Load the rows again (the app's refetch; a promise is awaited). Enables `list.refresh` and auto-refresh. */
  refresh?: () => unknown;
  /**
   * Seconds between automatic refreshes (with `refresh`); 0 or absent is off, a ref may change it. Skipped while
   * `list.editing` is true, the tab is hidden or a refresh runs; a skipped tick marks the list `stale`.
   */
  autoRefresh?: number | Ref<number>;
  /**
   * The app's server export (count, start a job, status, cancel). Up to `exportInlineLimit` rows, or a selection, are
   * built in the browser from `fetchPage`/`fetchAll`; more run as a server job. Without it, Export builds every row here.
   */
  exportAdapter?: ExportAdapter;
  /** Rows an export builds in the browser at most (with `exportAdapter`); default 2000. */
  exportInlineLimit?: number;
  /** Where the list keeps its export job ids across reloads; the browser's localStorage when absent. */
  exportStore?: ExportJobsStore;
}

export type ListStatus = "loading" | "error" | "empty" | "no-results" | "ready";

export interface List<R> extends ListChanges<R> {
  definition: ListDefinition<R>;
  /** The query to send to the server; held in the URL. Replace `filters` and `sort`, never mutate them. */
  query: ListQuery;
  rows: Ref<readonly R[]>;
  total: Ref<number>;
  /** True when the source provides a `total` row count; false for cursor paging (`hasMore` without `total`). */
  hasTotal: boolean;
  pages: ComputedRef<number>;
  /**
   * Rows per page: `size=` in the URL (with `definition.urlPageSize`), else the user's remembered choice from
   * `definition.pageSizes` (`prefs.pageSize`), else `definition.pageSize`, else 25.
   */
  pageSize: ComputedRef<number>;
  /**
   * The rows to ask the server for: one page (`offset` (page - 1) * pageSize) with numbered pages, or the first
   * `page * pageSize` rows (offset 0) in the "Load more" mode.
   */
  range: ComputedRef<{ offset: number; limit: number }>;
  /** "Load more" mode: ask for the next page under the shown rows (no-op when every row is shown). */
  loadMore: () => void;
  /** True when rows beyond the shown ones match. */
  canLoadMore: ComputedRef<boolean>;
  /** Where a column is pinned in a sticky table: the user's pin, else the column's `stick`, else none. */
  pinOf: (key: string) => ColumnPin;
  status: ComputedRef<ListStatus>;
  /** The source's error (null without one); the error state names its message. */
  error: Ref<unknown>;
  /** `UseListOptions.refresh` behind a guard: never two at once, a failure marks the list stale. */
  refresh?: () => Promise<void>;
  /** True while the rows on screen are being loaded again (the rows stay visible). */
  refreshing: ComputedRef<boolean>;
  /** True when an automatic refresh was skipped or a refresh failed: the rows may be out of date. */
  stale: Ref<boolean>;
  /** True after three failed refreshes in a row: automatic refreshing stops until a refresh works. */
  paused: Ref<boolean>;
  /** Set it while a row is edited in place: automatic refreshes wait until it is false again. */
  editing: Ref<boolean>;
  /** When `refresh` last finished well; null before. */
  updatedAt: Ref<Date | null>;
  /**
   * The auto-refresh interval in seconds (0 is off): `options.autoRefresh` when it is a ref, else an own one. It is a
   * field of a saved view: saving stores it, applying a view that has one sets it, and changing it marks the view
   * changed (`changes` has "refresh"). Bind it as the `v-model` of `UiRefreshButton`.
   */
  autoRefresh: Ref<number>;
  /** The saved view a shared link named, shown until the query changes. */
  sharedView: Ref<string | null>;
  /** The full URL of the exact current view, for "Copy link". */
  shareUrl: () => string;
  /** Filters and search that narrow the list, in words (chips, and the no-results message). */
  active: ComputedRef<ActiveFilter[]>;
  setFilter: (key: string, values: string[]) => void;
  /** Set the "is not" values of a filter (`select` and `multi`); an empty list clears them. */
  setExclude: (key: string, values: string[]) => void;
  /** Option counts of the facet filters; empty without `ListSource.facets`. */
  facets: Ref<FacetCounts>;
  /** Row counts of the quick filters; empty without `ListSource.quickCounts`. */
  quickCounts: Ref<Record<string, number>>;
  /** True while the query holds every value of this quick filter. */
  quickActive: (key: string) => boolean;
  /** Set the quick filter's filters, or clear them when it is already active. */
  toggleQuick: (key: string) => void;
  /** `ListSource.fetchAll`, when the app gave one. */
  fetchAll?: (query: ListQuery) => Promise<readonly R[]>;
  /** Export CSV (the dialog and Exports menu of the toolbar); there when the source can page or `exportAdapter` is set. */
  exports?: ListExport;
  clearFilters: () => void;
  /** Click on a sortable column: ascending, descending, then back to the default. */
  toggleSort: (key: string) => void;
  /** Shift-click on a sortable column: add it as a further sort level, or flip it, or drop it after descending. */
  addSort: (key: string) => void;
  selection: ListSelection;
  views: SavedViews;
  /** Apply a saved view; filters the definition no longer accepts are left out and reported in `dropped`. */
  applyView: (name: string) => void;
  /**
   * Back to the user's default view, else the definition's `defaultQuery` and `defaultSort`; the remembered density,
   * layout and columns are forgotten (the default view's layout applies when it has one).
   */
  resetToDefault: () => void;
  /** True when the query differs from that default (and one exists), or the layout prefs differ from theirs. */
  canResetToDefault: ComputedRef<boolean>;
  /** Set when the view or default just applied held dead filters; shown by the toolbar. */
  dropped: Ref<DroppedNotice | null>;
  updateDroppedView: () => void;
  dismissDropped: () => void;
  /** The view last applied or saved, whether the query or layout moved off it, and a save over it. */
  activeView: Ref<string | null>;
  modified: ComputedRef<boolean>;
  /** What differs from the active view, and a way back to it. */
  changes: ComputedRef<ViewChange[]>;
  revertActiveView: () => void;
  updateActiveView: () => void;
  prefs: ListPrefs;
  /** The layout shown: the `definition.urlView` key in the URL, else the remembered `prefs.view`. */
  view: ComputedRef<ViewMode>;
  /** Choose a layout: remembered in `prefs.view`, and written to the URL with `definition.urlView`. */
  setView: (view: ViewMode) => void;
  /** Set by `UiListView`: its box is too narrow for a table, so the `table` layout shows as cards. */
  narrow: Ref<boolean>;
  visibleColumns: ComputedRef<ListDefinition<R>["columns"][number][]>;
  /** The filters the filters panel shows, in order (`prefs.filters`, plus any filter holding a value). */
  shownFilters: ComputedRef<ListFilter[]>;
  /** False when the filter's `modes` leave out the layout shown: the app then leaves its value out of the query. */
  filterApplies: (key: string) => boolean;
  actionsFor: (row: R) => RowAction<R>[];
  /** Index of the keyboard-focused row (-1 for none) and its id. */
  focusIndex: Ref<number>;
  focusedId: ComputedRef<string | null>;
  /**
   * Attach to the list container's `keydown` (`UiListView` does). Off with `definition.shortcuts: false`. Escape works
   * in layers: an open menu (`<details>`) in the list closes first, then the selection clears.
   */
  onKeydown: (event: KeyboardEvent) => void;
  /** True while the shortcut list is open (`?`); `UiListView` shows it as a dialog. */
  helpOpen: Ref<boolean>;
}

/** The definition's columns in the user's order: pinned ones keep their place first, the rest follow `order`, then the unlisted. */
export function orderedColumns<R>(definition: ListDefinition<R>, order: readonly string[]): ListDefinition<R>["columns"][number][] {
  const rank = (key: string): number => {
    const at = order.indexOf(key);
    return at < 0 ? order.length : at;
  };
  const pinned = definition.columns.filter((column) => column.pinned === true);
  const rest = definition.columns.filter((column) => column.pinned !== true);
  return [...pinned, ...rest.map((column, at) => ({ column, at })).sort((a, b) => rank(a.column.key) - rank(b.column.key) || a.at - b.at).map((item) => item.column)];
}

/**
 * A column's pin: a `pinned` column (the row's name) always sticks to the start; otherwise the user's choice, else its
 * `stick`. Only a `table.sticky` list pins.
 */
export function columnPin<R>(definition: ListDefinition<R>, pins: Readonly<Record<string, ColumnPin>>, key: string): ColumnPin {
  if (definition.table?.sticky !== true) return "none";
  const column = definition.columns.find((candidate) => candidate.key === key);
  if (column?.pinned === true) return "start";
  return pins[key] ?? column?.stick ?? "none";
}

/** Columns pinned to the start first, then the rest, then the ones pinned to the end (each group keeps its order). */
function byPin<C extends { key: string }>(columns: readonly C[], pin: (key: string) => ColumnPin): C[] {
  return [...columns.filter((column) => pin(column.key) === "start"), ...columns.filter((column) => pin(column.key) === "none"), ...columns.filter((column) => pin(column.key) === "end")];
}

/** The shown columns in their order (user order, pins applied) and each column's pin. */
function columnsApi<R>(definition: ListDefinition<R>, prefs: ListPrefs): Pick<List<R>, "pinOf" | "visibleColumns"> {
  const pinOf = (key: string): ColumnPin => columnPin(definition, prefs.pins, key);
  const visibleColumns = computed(() => byPin(orderedColumns(definition, prefs.order).filter((column) => !prefs.hidden.includes(column.key)), pinOf));
  return { pinOf, visibleColumns };
}

/** The layout shown (the URL's, else the remembered one) and the choice that sets both. */
/** The filters the filters panel shows: the user's choice (`prefs.filters`) plus any filter holding a value. */
function filtersApi<R>(definition: ListDefinition<R>, state: { query: ListQuery; prefs: ListPrefs }): Pick<List<R>, "shownFilters" | "filterApplies"> {
  const byKey = new Map((definition.filters ?? []).map((filter) => [filter.key, filter]));
  const view = computed(() => state.query.view ?? state.prefs.view);
  const filterApplies = (key: string): boolean => {
    const modes = byKey.get(key)?.modes;
    return modes === undefined || modes.includes(view.value);
  };
  return {
    filterApplies,
    shownFilters: computed(() => shownFilterKeys(definition, state.prefs.filters, state.query).filter(filterApplies).flatMap((key) => byKey.get(key) ?? [])),
  };
}

function layoutApi<R>(definition: ListDefinition<R>, state: { query: ListQuery; prefs: ListPrefs }): Pick<List<R>, "view" | "setView" | "narrow" | "shownFilters" | "filterApplies"> {
  const { query, prefs } = state;
  return {
    ...filtersApi(definition, state),
    narrow: ref(false),
    view: computed(() => query.view ?? prefs.view),
    setView(view) {
      if (!viewAllowed(definition, view)) return;
      prefs.view = view;
      if (definition.urlView !== undefined) query.view = view;
    },
  };
}

type PagingApi = Pick<List<unknown>, "total" | "hasTotal" | "pageSize" | "range" | "loadMore" | "canLoadMore">;

/** Page size, the row range to fetch and "Load more"; a new page size or paging mode starts at page 1. */
function pagingApi<R>(definition: ListDefinition<R>, source: ListSource<R>, state: { query: ListQuery; prefs: ListPrefs }): PagingApi {
  const { query, prefs } = state;
  // Lazy: `rows` must not be read during setup (a consumer may derive them from `list.query`).
  const total: Ref<number> = source.total ?? computed(() => source.rows.value.length);
  const hasTotal = source.total !== undefined;
  const pageSize = computed(() => query.size ?? prefs.pageSize ?? definition.pageSize ?? 25);
  watch(
    () => [pageSize.value, prefs.paging],
    () => {
      query.page = 1;
    },
  );
  if (hasTotal) clampPage(source, query, { pageSize: () => pageSize.value, more: () => prefs.paging === "more" });
  const canLoadMore = computed(() => (source.hasMore !== undefined ? source.hasMore.value : source.rows.value.length < total.value));
  return {
    total,
    hasTotal,
    pageSize,
    range: computed(() => (!hasTotal || prefs.paging === "more" ? { offset: 0, limit: query.page * pageSize.value } : { offset: (query.page - 1) * pageSize.value, limit: pageSize.value })),
    loadMore() {
      if ((!hasTotal || prefs.paging === "more") && canLoadMore.value) query.page += 1;
    },
    canLoadMore,
  };
}

function statusOf(source: ListSource<unknown>, active: readonly ActiveFilter[]): ListStatus {
  const count = source.rows.value.length;
  if (source.loading?.value === true && count === 0) return "loading";
  if (source.error?.value !== undefined && source.error.value !== null) return "error";
  if (count > 0) return "ready";
  return active.length > 0 ? "no-results" : "empty";
}

/** `fetchAll` as an optional property (absent, not undefined) for `exactOptionalPropertyTypes`. */
function optionalFetchAll<R>(source: ListSource<R>): Pick<List<R>, "fetchAll"> {
  return source.fetchAll === undefined ? {} : { fetchAll: source.fetchAll };
}

type ExportInput<R> = Pick<ListExportContext<R>, "definition" | "query" | "selection" | "columns"> & { total: Ref<number> };

/** The export controller, absent when the list can neither page its source nor start a server job. */
function optionalExports<R>(input: ExportInput<R>, source: ListSource<R>, options: UseListOptions<R>): Pick<List<R>, "exports"> {
  if (source.fetchPage === undefined && source.fetchAll === undefined && options.exportAdapter === undefined) return {};
  // Cursor paging has no count of its own: an export built without the adapter's count would stop at the loaded rows.
  if (source.total === undefined && options.exportAdapter === undefined) return {};
  const { total, ...context } = input;
  return {
    exports: createListExport({
      ...context,
      total: () => total.value,
      fetchPage: source.fetchPage,
      fetchAll: source.fetchAll,
      adapter: options.exportAdapter,
      inlineLimit: options.exportInlineLimit,
      store: options.exportStore,
    }),
  };
}

function clearFiltersIn(query: ListQuery): void {
  query.q = "";
  query.filters = {};
  query.exclude = undefined;
}

function withList(lists: Record<string, string[]> | undefined, key: string, values: readonly string[]): Record<string, string[]> {
  const next = { ...lists };
  if (values.length === 0) Reflect.deleteProperty(next, key);
  else next[key] = [...values];
  return next;
}

// A value is never both "is" and "is not" on one filter: the latest action wins, so "Not done" works while "done" is
// picked. `queryFromUrl` drops such an exclusion, so keeping both would change the query on reload.
function setFilterIn(query: ListQuery, key: string, values: string[]): void {
  query.filters = withList(query.filters, key, values);
  const clash = query.exclude?.[key];
  if (clash !== undefined && clash.some((value) => values.includes(value))) {
    const exclude = withList(query.exclude, key, clash.filter((value) => !values.includes(value)));
    query.exclude = Object.keys(exclude).length > 0 ? exclude : undefined;
  }
}

function setExcludeIn(query: ListQuery, key: string, values: string[]): void {
  const exclude = withList(query.exclude, key, values);
  query.exclude = Object.keys(exclude).length > 0 ? exclude : undefined;
  const clash = query.filters[key];
  if (clash !== undefined && clash.some((value) => values.includes(value))) {
    query.filters = withList(query.filters, key, clash.filter((value) => !values.includes(value)));
  }
}

const sameSet = (a: readonly string[] | undefined, b: readonly string[]): boolean =>
  a !== undefined && a.length === b.length && b.every((value) => a.includes(value));

function quickIsActive(query: ListQuery, quick: QuickFilter | undefined): boolean {
  if (quick === undefined) return false;
  const filters = Object.entries(quick.filters ?? {});
  const exclude = Object.entries(quick.exclude ?? {});
  return (
    filters.length + exclude.length > 0 &&
    filters.every(([key, values]) => sameSet(query.filters[key], values)) &&
    exclude.every(([key, values]) => sameSet(query.exclude?.[key], values))
  );
}

function toggleQuickIn<R>(definition: ListDefinition<R>, query: ListQuery, key: string): void {
  const quick = definition.quickFilters?.find((candidate) => candidate.key === key);
  if (quick === undefined) return;
  const on = !quickIsActive(query, quick);
  for (const [filterKey, values] of Object.entries(quick.filters ?? {})) setFilterIn(query, filterKey, on ? [...values] : []);
  for (const [filterKey, values] of Object.entries(quick.exclude ?? {})) setExcludeIn(query, filterKey, on ? [...values] : []);
}

function quickApi<R>(definition: ListDefinition<R>, source: ListSource<R>, query: ListQuery): Pick<List<R>, "quickCounts" | "quickActive" | "toggleQuick"> {
  return {
    quickCounts: source.quickCounts ?? ref<Record<string, number>>({}),
    quickActive: (key) => quickIsActive(query, definition.quickFilters?.find((candidate) => candidate.key === key)),
    toggleQuick: (key) => toggleQuickIn(definition, query, key),
  };
}

function toggleSortIn<R>(definition: ListDefinition<R>, query: ListQuery, key: string): void {
  const column = definition.columns.find((candidate) => candidate.key === key);
  if (column?.sortable !== true) return;
  const current = query.sort;
  if (current?.key !== key) query.sort = { key, direction: "asc" };
  else if (current.direction === "asc") query.sort = { key, direction: "desc" };
  else {
    // A descending default on this column cannot be "back to": ascending is the other state.
    const base = emptyQuery(definition).sort;
    query.sort = base?.key === key && base.direction === "desc" ? { key, direction: "asc" } : base;
  }
  query.then = undefined;
}

function addSortIn<R>(definition: ListDefinition<R>, query: ListQuery, key: string): void {
  const column = definition.columns.find((candidate) => candidate.key === key);
  if (column?.sortable !== true) return;
  // A named order takes no further levels: shift-click on a header starts a column sort instead.
  const named = query.sort !== null && isNamedSort(definition, query.sort.key);
  const levels = [...(query.sort === null || named ? [] : [query.sort]), ...(query.then ?? [])];
  const at = levels.findIndex((level) => level.key === key);
  if (at < 0) levels.push({ key, direction: "asc" });
  else if (levels[at]?.direction === "asc") levels[at] = { key, direction: "desc" };
  else levels.splice(at, 1);
  query.sort = levels[0] ?? null;
  query.then = levels.length > 1 ? levels.slice(1) : undefined;
}

function sortApi<R>(definition: ListDefinition<R>, query: ListQuery): Pick<List<R>, "toggleSort" | "addSort"> {
  return { toggleSort: (key) => toggleSortIn(definition, query, key), addSort: (key) => addSortIn(definition, query, key) };
}

/** A filter with loaded options and an active value (URL, saved view, quick filter) loads them, so its chip gets labels. */
function loadActiveOptions<R>(definition: ListDefinition<R>, query: ListQuery): void {
  watch(
    () => [query.filters, query.exclude],
    () => {
      for (const filter of definition.filters ?? []) {
        if (typeof filter.options !== "function") continue;
        const used = (query.filters[filter.key]?.length ?? 0) + (query.exclude?.[filter.key]?.length ?? 0);
        if (used > 0) void loadFilterOptions(filter);
      }
    },
    { immediate: true },
  );
}

/**
 * Rows removed (or a stale link) can leave the URL on a page past the last one: go to the last page. At mount and when
 * the total arrives or changes, never while loading (the old total is another query's) nor for 0 (not loaded yet).
 * `total` and `loading` are first read after setup (post flush), so a consumer may derive them from `list.query`.
 * A page change alone never clamps: the total may still be the previous query's.
 */
function clampPage<R>(source: ListSource<R>, query: ListQuery, paging: { pageSize: () => number; more: () => boolean }): void {
  const started = ref(false);
  watchPostEffect(() => {
    started.value = true;
  });
  watch(
    () => (started.value ? ([source.total?.value ?? 0, source.loading?.value === true] as const) : null),
    (state) => {
      if (state === null) return;
      const [total, loading] = state;
      if (loading || total <= 0 || paging.more()) return;
      const last = pageCount(total, paging.pageSize());
      if (query.page > last) query.page = last;
    },
  );
}

function resetOnQueryChange(query: ListQuery, selection: ListSelection, focusIndex: Ref<number>): void {
  // "All matching" and exclusions mean nothing for another search or filter set.
  watch(
    () => [query.q, query.qIn, query.filters, query.exclude],
    () => selection.clear(),
  );
  // A new page or result set starts without a stale keyboard position.
  watch(
    () => [query.page, query.q, query.qIn, query.filters, query.exclude, query.sort, query.then],
    () => {
      focusIndex.value = -1;
    },
  );
}

interface KeydownContext<R> {
  definition: ListDefinition<R>;
  rows: Ref<readonly R[]>;
  focusIndex: Ref<number>;
  selection: ListSelection;
  options: UseListOptions<R>;
  helpOpen: Ref<boolean>;
}

/** `/` without `onSearch`: the search box `UiListToolbar` marks with this list's id. */
function focusSearchBox(id: string): void {
  if (typeof document === "undefined") return;
  const box = [...document.querySelectorAll<HTMLElement>("[data-list-search]")].find((element) => element.dataset.listSearch === id);
  box?.focus();
}

/** Escape's first layer: close the open menu (`<details>`) the key came from inside the list, focus its summary. */
function closeOpenMenu(event: KeyboardEvent): boolean {
  const target = event.target instanceof Element ? event.target : null;
  const menu = target?.closest("details[open]");
  if (!(menu instanceof HTMLDetailsElement) || !(event.currentTarget instanceof Node) || !event.currentTarget.contains(menu)) return false;
  menu.open = false;
  menu.querySelector("summary")?.focus();
  return true;
}

function keydownHandler<R>(context: KeydownContext<R>): (event: KeyboardEvent) => void {
  const { definition, rows, focusIndex, selection, options, helpOpen } = context;
  function move(delta: number): void {
    const last = rows.value.length - 1;
    if (last < 0) return;
    focusIndex.value = Math.min(last, Math.max(0, focusIndex.value + delta));
  }
  function selectPage(): boolean {
    if (!hasSelection(definition)) return false;
    const ids = rows.value.map((row) => definition.rowId(row));
    if (selection.pageState(ids) !== "all") selection.togglePage(ids);
    return true;
  }
  function escape(event: KeyboardEvent): boolean {
    if (event.defaultPrevented) return false; // an inner layer (a menu, a dialog) took it
    if (closeOpenMenu(event)) return true;
    if (!selection.any.value) return false;
    selection.clear();
    return true;
  }
  function run(action: ListKeyAction, event: KeyboardEvent): boolean {
    const row = rows.value[focusIndex.value];
    if (action === "next" || action === "previous") move(action === "next" ? 1 : -1);
    else if (action === "toggle" && row !== undefined && hasSelection(definition)) selection.toggle(definition.rowId(row));
    else if (action === "open" && row !== undefined) options.onOpen?.(row);
    else if (action === "search") (options.onSearch ?? (() => focusSearchBox(definition.id)))();
    else if (action === "help") helpOpen.value = true;
    else if (action === "selectPage") return selectPage();
    else if (action === "clear") return escape(event);
    else return false;
    return true;
  }
  return (event) => {
    if (definition.shortcuts === false) return;
    const action = listKeyAction(event);
    if (action !== null && run(action, event)) event.preventDefault();
  };
}

type SourceApi = Pick<List<unknown>, "total" | "pages" | "error" | "autoRefresh"> & Omit<ListRefresh, "refresh"> & { refresh?: () => Promise<void> };

/** Totals, the error, refresh, auto-refresh and their markers; `refresh` is only there when the app passed one. */
function sourceApi<R>(source: ListSource<R>, options: UseListOptions<R>, extra: { total: Ref<number>; pageSize: () => number; every: Ref<number> }): SourceApi {
  const { total, pageSize, every } = extra;
  const { refresh, ...state } = useListRefresh({
    refresh: options.refresh ?? (() => undefined),
    ...(options.refresh === undefined ? {} : { every }),
    ...(source.loading === undefined ? {} : { loading: source.loading }),
    hasRows: () => source.rows.value.length > 0,
  });
  const own = {
    ...state,
    total,
    pages: computed(() => pageCount(total.value, pageSize())),
    error: source.error ?? ref<unknown>(null),
    autoRefresh: every,
  };
  return options.refresh === undefined ? own : { ...own, refresh };
}

/** The keyboard part of a list: the focused row, the shortcut list and the key handler. */
function keysApi<R>(context: Omit<KeydownContext<R>, "focusIndex" | "helpOpen">): Pick<List<R>, "focusIndex" | "focusedId" | "onKeydown" | "helpOpen"> {
  const { definition, rows } = context;
  const focusIndex = ref(-1);
  const helpOpen = ref(false);
  const focusedId = computed(() => {
    const row = rows.value[focusIndex.value];
    return row === undefined ? null : definition.rowId(row);
  });
  return { focusIndex, focusedId, helpOpen, onKeydown: keydownHandler({ ...context, focusIndex, helpOpen }) };
}

/** The active filter chips, without those of a filter that does not apply in the current layout. */
function activeChips<R>(definition: ListDefinition<R>, query: ListQuery, filterApplies: (key: string) => boolean): ComputedRef<ActiveFilter[]> {
  const text = useListText();
  return computed(() => activeFilters(definition, query, { search: text.search, not: text.filterNot, none: text.filterNone }).filter((chip) => filterApplies(chip.key)));
}

/** The auto-refresh interval as a ref: the app's own ref when it passed one, else a new one. */
function intervalRef(option: number | Ref<number> | undefined): Ref<number> {
  return isRef(option) ? option : ref(option ?? 0);
}

/** The list's query, held in the URL; `follow` is called once the views exist. */
function urlQuery<R>(definition: ListDefinition<R>) {
  const route = useRoute();
  // Set once the views exist: `ov` (the view a pin opened) stays in the URL only while that view is on screen.
  let showsOpenedView: (name: unknown) => boolean = () => true;
  const openKey = listUrlKey(definition, OPEN_VIEW_KEY);
  const query = useUrlState<ListQuery>(
    (url) => queryFromUrl(definition, url),
    (state) => queryToUrl(definition, state),
    {
      resetKeys: ["q", "qIn", "filters", "exclude", "sort", "then"],
      // The page's own keys (`view`, `tab`) stay; a shared view's name goes on the first change, as before.
      owns: (key) =>
        key === listUrlKey(definition, SHARED_VIEW_KEY) || isListUrlKey(definition, key) || (key === openKey && !showsOpenedView(route.query[openKey])),
    },
  );
  const follow = (shows: (name: unknown) => boolean): void => {
    showsOpenedView = shows;
  };
  return { query, follow };
}

/** The state of one list page from its definition. Pass the server data in `source`. */
export function useList<R>(definition: ListDefinition<R>, source: ListSource<R>, options: UseListOptions<R> = {}): List<R> {
  const { query, follow } = urlQuery(definition);
  const selection = createSelection();
  const autoRefresh = intervalRef(options.autoRefresh);
  const keys = keysApi({ definition, rows: source.rows, selection, options });
  resetOnQueryChange(query, selection, keys.focusIndex);
  loadActiveOptions(definition, query as ListQuery);

  const prefs = useListPrefs(definition, options.prefsStore);
  const layout = layoutApi(definition, { query: query as ListQuery, prefs });
  const active = activeChips(definition, query as ListQuery, layout.filterApplies);
  const status = computed<ListStatus>(() => statusOf(source, active.value));
  const listViews = useListViews(definition, { query: query as ListQuery, prefs, autoRefresh }, options.viewsStore);
  follow(listViews.showsOpenedView);
  const { pinOf, visibleColumns } = columnsApi(definition, prefs);
  const paging = pagingApi(definition, source, { query: query as ListQuery, prefs });
  return {
    definition,
    query: query as ListQuery,
    rows: source.rows,
    status,
    ...sourceApi(source, options, { total: paging.total, pageSize: () => paging.pageSize.value, every: autoRefresh }),
    ...paging,
    pinOf,
    active,
    setFilter: (key, values) => setFilterIn(query, key, values),
    setExclude: (key, values) => setExcludeIn(query, key, values),
    facets: source.facets ?? ref<FacetCounts>({}),
    ...quickApi(definition, source, query as ListQuery),
    ...optionalFetchAll(source),
    clearFilters: () => clearFiltersIn(query as ListQuery),
    ...sortApi(definition, query as ListQuery),
    selection,
    ...listViews,
    prefs,
    ...layout,
    visibleColumns,
    ...optionalExports({ definition, query: query as ListQuery, selection, columns: () => visibleColumns.value, total: paging.total }, source, options),
    actionsFor: (row) => (definition.rowActions ?? []).filter((action) => action.when?.(row) ?? true),
    ...keys,
    ...createListChanges({ definition, rows: source.rows, query: query as ListQuery, selection, text: useListText() }),
  };
}
