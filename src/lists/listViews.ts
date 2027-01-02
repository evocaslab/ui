import { computed, ref, watch, type ComputedRef, type Ref } from "vue";
import { useRoute, useRouter } from "vue-router";

import type { ListDefinition, ListQuery } from "./listDefinition";
import { cleanQuery, defaultListQuery, isFilterUrlKey, listUrlKey, savedPart, searchKeyOf, viewQuery } from "./listQuery";
import { isAutoRefreshSeconds } from "../shell/autoRefresh";
import { savedOptionsOf, type SavedLayoutOptions } from "./listLayouts";
import { CARD_SIZES, cleanFilterKeys, cleanWidths, defaultPrefs, resetPrefs, ROW_HEIGHTS, viewAllowed, type ListPrefs } from "./listPrefs";
import { useSavedViews, type SavedLayout, type SavedViews, type SavedViewsStore } from "./savedViews";

/** A saved view (or the default) held filters the definition no longer accepts; the rest was applied. */
export interface DroppedNotice {
  view: string;
  /** Filter values that were left out. */
  count: number;
}

export interface ListViews {
  views: SavedViews;
  applyView: (name: string) => void;
  resetToDefault: () => void;
  canResetToDefault: ComputedRef<boolean>;
  dropped: Ref<DroppedNotice | null>;
  /** Re-save the dropped view without the dead filters; the only way a view is ever changed for the user. */
  updateDroppedView: () => void;
  dismissDropped: () => void;
  /** The view last applied or saved, or null; "modified" and "update view" refer to it. */
  activeView: Ref<string | null>;
  /** True when the query or the layout differs from the active view. */
  modified: ComputedRef<boolean>;
  /** What differs from the active view (search, sort, filters, layout); empty when `modified` is false. */
  changes: ComputedRef<ViewChange[]>;
  /** Put the active view's query and layout back, dropping the changes. */
  revertActiveView: () => void;
  /** Save the current query and layout over the active view. */
  updateActiveView: () => void;
  /** The saved view a shared link named (`sv=` in the URL), until the query changes; null otherwise. */
  sharedView: Ref<string | null>;
  /** The full URL of the exact current view; it names the active view when the list is still on it. */
  shareUrl: () => string;
  /** True while the URL's `ov` names the view on screen; the URL drops the key once the list differs from it. */
  showsOpenedView: (name: unknown) => boolean;
}

/** The URL key of a shared link that names the saved view it was copied from. */
export const SHARED_VIEW_KEY = "sv";

/** The URL key that opens the list on a saved view of this user (a view pin), unlike a shared link's `sv`. */
export const OPEN_VIEW_KEY = "ov";

/** The layout a view keeps; with a layout registry also the values of the settings the layout declares. */
function layoutOf<R>(definition: ListDefinition<R>, prefs: ListPrefs, { autoRefresh, shown }: { autoRefresh?: number | undefined; shown?: ListQuery["view"] } = {}): SavedLayout {
  // The URL's layout (`urlView`) is the one on screen.
  const view = viewAllowed(definition, shown) ? shown : prefs.view;
  const layout: SavedLayout = { view, hidden: [...prefs.hidden], order: [...prefs.order] };
  // Only when the list has an interval, so a list without one saves and compares as before.
  if (autoRefresh !== undefined) layout.autoRefresh = autoRefresh;
  // Only when set, so a view saved before widths existed does not show as modified.
  if (Object.keys(prefs.widths).length > 0) layout.widths = { ...prefs.widths };
  if (definition.layouts !== undefined) layout.options = savedOptionsOf(definition.layouts, view, prefs);
  if (prefs.filters !== null) layout.filters = [...prefs.filters];
  return layout;
}

/** Put a saved view's layout settings back; unknown values (from an older or edited store) are ignored. */
function applyOptions(prefs: ListPrefs, options: SavedLayoutOptions | undefined): void {
  if (typeof options !== "object" || options === null) return;
  const density = (["comfortable", "compact"] as const).find((value) => value === options.density);
  if (density !== undefined) prefs.density = density;
  const cardSize = CARD_SIZES.find((value) => value === options.cardSize);
  if (cardSize !== undefined) prefs.cardSize = cardSize;
  const rowHeight = ROW_HEIGHTS.find((value) => value === options.rowHeight);
  if (rowHeight !== undefined) prefs.rowHeight = rowHeight;
}

/** The URL keys that make a query the user's own; `page` alone does not. A shared view's name counts too. */
function hasOwnKeys<R>(definition: ListDefinition<R>, url: Record<string, unknown>): boolean {
  const own = [searchKeyOf(definition), "sort", SHARED_VIEW_KEY, OPEN_VIEW_KEY].map((name) => listUrlKey(definition, name));
  return Object.keys(url).some((key) => own.includes(key) || isFilterUrlKey(definition, key));
}

interface SharedContext<R> {
  definition: ListDefinition<R>;
  views: SavedViews;
  query: ListQuery;
  prefs: ListPrefs;
  autoRefresh?: Ref<number> | undefined;
  activeView: Ref<string | null>;
}

/**
 * The view name a shared link carries. The URL's query is applied as it is; when this browser has a view of that name
 * with the same query, it becomes the active view. The name is shown until the query changes.
 */
function sharedViewFrom<R>(url: Record<string, unknown>, context: SharedContext<R>): Ref<string | null> {
  const { definition, views, query, activeView } = context;
  const raw = url[listUrlKey(definition, SHARED_VIEW_KEY)];
  const name = typeof raw === "string" && raw.trim() !== "" ? raw.trim().slice(0, 100) : null;
  const shared = ref<string | null>(name);
  if (name === null) return shared;
  const local = views.kind(name) === "view" ? views.query(name) : undefined;
  if (local !== undefined && JSON.stringify(savedPart(definition, local)) === JSON.stringify(savedPart(definition, query))) {
    activeView.value = name;
    const layout = views.layout(name);
    if (layout !== undefined) applyLayout(definition, context.prefs, layout);
  }
  watch(
    () => [query.q, query.qIn, query.sort, query.then, query.filters, query.exclude],
    () => {
      shared.value = null;
    },
  );
  return shared;
}

/** Same saved part: filters a view never holds do not count, nor does the order of the filter keys. */
function sameView<R>(definition: ListDefinition<R>, a: ListQuery, b: ListQuery): boolean {
  return JSON.stringify(savedPart(definition, a)) === JSON.stringify(savedPart(definition, b));
}

/** Filters a view never holds keep their current value when a view is applied. */
function keptFilters<R>(definition: ListDefinition<R>, query: ListQuery): Record<string, string[]> {
  const kept: Record<string, string[]> = {};
  for (const filter of definition.filters ?? []) {
    const values = query.filters[filter.key];
    if (filter.saveable === false && values !== undefined) kept[filter.key] = values;
  }
  return kept;
}

/** Same for "is not" values: unsaveable filters keep theirs, the view's apply to the rest. */
function keptExclude<R>(definition: ListDefinition<R>, query: ListQuery, fromView: ListQuery["exclude"]): ListQuery["exclude"] {
  const merged: Record<string, string[]> = { ...fromView };
  for (const filter of definition.filters ?? []) {
    if (filter.saveable !== false) continue;
    const own = query.exclude?.[filter.key];
    if (own === undefined) Reflect.deleteProperty(merged, filter.key);
    else merged[filter.key] = own;
  }
  return Object.keys(merged).length > 0 ? merged : undefined;
}

/** A stored view's filters minus the ones the definition says a view never holds (unknown keys stay, for the notice). */
function withoutUnsaveable<R>(definition: ListDefinition<R>, filters: Record<string, string[]>): Record<string, string[]> {
  const never = new Set((definition.filters ?? []).filter((filter) => filter.saveable === false).map((filter) => filter.key));
  return Object.fromEntries(Object.entries(filters).filter(([key]) => !never.has(key)));
}

/**
 * Put a view's query into the live query; returns how many filter values the definition no longer accepts. A saved
 * filter (`keepSort`) brings only its search and filters: the sort stays as it is.
 */
function applyQuery<R>(definition: ListDefinition<R>, query: ListQuery, entry: { next: ListQuery; keepSort: boolean }): number {
  const { next, keepSort } = entry;
  const { query: cleaned, dropped: lost } = cleanQuery(definition, { ...next, filters: withoutUnsaveable(definition, next.filters) });
  query.q = cleaned.q;
  query.qIn = cleaned.qIn;
  if (!keepSort && definition.savedView?.sort !== false) {
    query.sort = cleaned.sort;
    query.then = next.then?.filter((level) => definition.columns.some((column) => column.key === level.key && column.sortable === true));
  }
  query.filters = { ...cleaned.filters, ...keptFilters(definition, query) };
  query.exclude = keptExclude(definition, query, cleaned.exclude);
  query.page = 1;
  return lost.reduce((sum, item) => sum + item.values.length, 0);
}

/** Re-save view `name` without the filters the definition no longer accepts, keeping its layout. */
function resaveClean<R>(definition: ListDefinition<R>, views: SavedViews, name: string | undefined): void {
  const stored = name === undefined ? undefined : views.query(name);
  if (name === undefined || stored === undefined) return;
  const clean = cleanQuery(definition, stored).query;
  if (views.kind(name) === "filters") views.saveFilters(name, clean);
  else views.save(name, clean, views.layout(name));
}

/** What the list remembers by a view's name, so a rename can follow it. */
interface NamedRefs {
  activeView: Ref<string | null>;
  sharedView: Ref<string | null>;
  dropped: Ref<DroppedNotice | null>;
}

/**
 * The views with `save` and `saveFilters` storing only the saveable part; they throw when the entry is too big for a
 * server store. Saving a view makes it the active one; saving a filter leaves the active view as it is. A rename moves
 * what the list holds by that name.
 */
function guardedViews<R>(definition: ListDefinition<R>, views: SavedViews, own: NamedRefs & { prefs: ListPrefs; autoRefresh?: Ref<number> | undefined }): SavedViews {
  return {
    ...views,
    rename(name, wanted) {
      if (!views.rename(name, wanted)) return false;
      const next = wanted.trim();
      if (own.activeView.value === name) own.activeView.value = next;
      if (own.sharedView.value === name) own.sharedView.value = next;
      if (own.dropped.value?.view === name) own.dropped.value = { ...own.dropped.value, view: next };
      return true;
    },
    remove(name) {
      const restore = views.remove(name);
      if (restore === null) return null;
      const wasActive = own.activeView.value === name;
      if (wasActive) own.activeView.value = null;
      if (own.sharedView.value === name) own.sharedView.value = null;
      if (own.dropped.value?.view === name) own.dropped.value = null;
      return () => {
        const restored = restore();
        if (restored && wasActive && own.activeView.value === null) own.activeView.value = name;
        return restored;
      };
    },
    save(name, next) {
      viewQuery(definition, next);
      views.save(name, { ...savedPart(definition, next), page: 1 }, layoutOf(definition, own.prefs, { autoRefresh: own.autoRefresh?.value, shown: next.view }));
      if (name.trim() !== "") own.activeView.value = name.trim();
    },
    saveFilters(name, next) {
      viewQuery(definition, next);
      views.saveFilters(name, { ...savedPart(definition, next), page: 1 });
    },
  };
}

/** Restore a view's layout; columns and a map or calendar view the definition lacks are left out. */
function applyLayout<R>(definition: ListDefinition<R>, prefs: ListPrefs, layout: SavedLayout): void {
  const known = new Set(definition.columns.map((column) => column.key));
  const pinned = new Set(definition.columns.filter((column) => column.pinned === true).map((column) => column.key));
  if (viewAllowed(definition, layout.view)) prefs.view = layout.view;
  prefs.hidden = layout.hidden.filter((key) => known.has(key) && !pinned.has(key));
  prefs.order = layout.order.filter((key) => known.has(key));
  prefs.widths = cleanWidths(layout.widths, known);
  prefs.filters = cleanFilterKeys(definition, layout.filters);
  applyOptions(prefs, layout.options);
}

/** What of the current list differs from a saved view: its search, sort, filters, layout or refresh interval (empty when nothing). */
export type ViewChange = "search" | "sort" | "filters" | "layout" | "refresh";

/** What the views read and write: the query, the prefs and, when the list has one, the auto-refresh interval. */
interface ViewState {
  query: ListQuery;
  prefs: ListPrefs;
  autoRefresh?: Ref<number> | undefined;
}

/** What differs between the stored view `name` and the current query and layout. */
function changesFrom<R>(definition: ListDefinition<R>, views: SavedViews, current: { name: string; query: ListQuery; prefs: ListPrefs; autoRefresh?: Ref<number> | undefined }): ViewChange[] {
  const { name } = current;
  const stored = views.query(name);
  if (stored === undefined) return [];
  const was = savedPart(definition, stored);
  const now = savedPart(definition, current.query);
  const differs = (a: unknown, b: unknown): boolean => JSON.stringify(a) !== JSON.stringify(b);
  const changes: ViewChange[] = [];
  if (differs([was.q, was.qIn], [now.q, now.qIn])) changes.push("search");
  if (differs([was.sort, was.then], [now.sort, now.then])) changes.push("sort");
  if (differs([was.filters, was.exclude], [now.filters, now.exclude])) changes.push("filters");
  const layout = views.layout(name);
  if (layout !== undefined) {
    const layoutNow = layoutOf(definition, current.prefs, { autoRefresh: current.autoRefresh?.value, shown: current.query.view });
    // A view saved before its layout settings were kept compares without them.
    if (layout.options === undefined) delete layoutNow.options;
    // The interval is its own change, and a view saved without one never differs on it.
    const { autoRefresh: savedSeconds, ...layoutWas } = layout;
    const { autoRefresh: nowSeconds, ...layoutRest } = layoutNow;
    if (differs(layoutWas, layoutRest)) changes.push("layout");
    if (savedSeconds !== undefined && nowSeconds !== undefined && savedSeconds !== nowSeconds) changes.push("refresh");
  }
  // Anything else in the saved part (a key this list added) still counts as a change, under "filters".
  if (changes.length === 0 && differs(was, now)) changes.push("filters");
  return changes;
}

/** True when the query or the layout differs from the stored view `name`. */
function differsFrom<R>(definition: ListDefinition<R>, views: SavedViews, current: { name: string; query: ListQuery; prefs: ListPrefs; autoRefresh?: Ref<number> | undefined }): boolean {
  return changesFrom(definition, views, current).length > 0;
}

/** The prefs a reset leads to: the defaults, with the default view's layout over them. */
function targetPrefs<R>(definition: ListDefinition<R>, views: SavedViews): ListPrefs {
  const expected = defaultPrefs(definition);
  const layout = views.defaultName.value === null ? undefined : views.layout(views.defaultName.value);
  if (layout !== undefined) applyLayout(definition, expected, layout);
  return expected;
}

/** True when "Reset to default" would change something: the query (when a default exists) or the layout prefs. */
function awayFromDefault<R>(context: Omit<SharedContext<R>, "activeView">, target: ListQuery): boolean {
  const { definition, views, query, prefs } = context;
  const hasDefault = views.defaultName.value !== null || definition.defaultSort !== undefined || definition.defaultQuery !== undefined;
  const expected = targetPrefs(definition, views);
  return (
    (hasDefault && !sameView(definition, query, target)) ||
    JSON.stringify(layoutOf(definition, prefs)) !== JSON.stringify(layoutOf(definition, expected)) ||
    prefs.cardSize !== expected.cardSize ||
    (query.view !== undefined && query.view !== expected.view) ||
    prefs.density !== expected.density ||
    prefs.rowHeight !== expected.rowHeight ||
    prefs.paging !== expected.paging ||
    prefs.pageSize !== expected.pageSize ||
    JSON.stringify(prefs.pins) !== JSON.stringify(expected.pins)
  );
}

/** The default prefs, and no layout of its own in the URL (`urlView`). */
function resetLayout<R>(definition: ListDefinition<R>, state: { query: ListQuery; prefs: ListPrefs }): void {
  resetPrefs(definition, state.prefs);
  state.query.view = undefined;
}

/** `applyLayout`; with `urlView` the URL's layout wins over prefs, so the view's layout goes there too. */
function applyViewLayout<R>(definition: ListDefinition<R>, state: ViewState, layout: SavedLayout): void {
  applyLayout(definition, state.prefs, layout);
  // A view saved without an interval leaves the user's current one alone (no surprise polling).
  if (state.autoRefresh !== undefined && isAutoRefreshSeconds(layout.autoRefresh)) state.autoRefresh.value = layout.autoRefresh;
  if (definition.urlView !== undefined && viewAllowed(definition, layout.view)) state.query.view = layout.view;
}

/**
 * On a visit without list keys in the URL: the user's default view, else the app's first-visit view. A link's own
 * layout (the `urlView` key) stays over the default view's. With an async store the default view arrives later: it is
 * applied when the store has read, unless the user changed the query meanwhile.
 */
function applyInitial<R>(definition: ListDefinition<R>, state: { views: SavedViews; query: ListQuery }, apply: (next: ListQuery, name: string | null) => void): void {
  const { views, query } = state;
  const linkView = query.view;
  const own = hasOwnKeys(definition, useRoute().query);
  const initial = views.defaultQuery() ?? (definition.defaultQuery === undefined ? undefined : defaultListQuery(definition));
  if (initial !== undefined && !own) apply(initial, views.defaultName.value);
  if (linkView !== undefined) query.view = linkView;
  if (views.ready.value || own) return;
  const before = JSON.stringify(savedPart(definition, query));
  watch(
    views.ready,
    () => {
      const later = views.defaultQuery();
      if (later === undefined || JSON.stringify(savedPart(definition, query)) !== before) return;
      apply(later, views.defaultName.value);
      if (linkView !== undefined) query.view = linkView;
    },
    { once: true },
  );
}

/** The share link of the current view and the view name a shared link brought in. */
function shareApi<R>(context: SharedContext<R>): Pick<ListViews, "sharedView" | "shareUrl"> {
  const { definition, views, query, prefs, activeView, autoRefresh } = context;
  const route = useRoute();
  const router = useRouter();
  return {
    sharedView: sharedViewFrom(route.query, context),
    shareUrl() {
      const active = activeView.value;
      const name = active !== null && !differsFrom(definition, views, { name: active, query, prefs, autoRefresh }) ? active : null;
      const svKey = listUrlKey(definition, SHARED_VIEW_KEY);
      // `ov` names a view of this user only, so it never travels in a link.
      const ovKey = listUrlKey(definition, OPEN_VIEW_KEY);
      const rest = Object.fromEntries(Object.entries(route.query).filter(([key]) => key !== svKey && key !== ovKey));
      const href = router.resolve({ path: route.path, hash: route.hash, query: name === null ? rest : { ...rest, [svKey]: name } }).href;
      return new URL(href, window.location.href).toString();
    },
  };
}

/** What differs from the active view, whether anything does, and the way back to it. */
function changesApi<R>(
  context: { definition: ListDefinition<R>; views: SavedViews; state: ViewState; activeView: Ref<string | null> },
  apply: (next: ListQuery, name: string | null) => void,
): Pick<ListViews, "changes" | "modified" | "revertActiveView"> {
  const { definition, views, state, activeView } = context;
  const changes = computed(() => (activeView.value === null ? [] : changesFrom(definition, views, { name: activeView.value, ...state })));
  return {
    changes,
    modified: computed(() => changes.value.length > 0),
    revertActiveView() {
      const name = activeView.value;
      const next = name === null ? undefined : views.query(name);
      if (name !== null && next !== undefined) apply(next, name);
    },
  };
}

/**
 * Apply the view the URL's `ov` names, on a visit and each time it changes (a second view pin on the same page), once
 * the views are read. A name this user has no view of changes nothing.
 */
function openViewFromUrl<R>(definition: ListDefinition<R>, views: SavedViews, apply: (next: ListQuery, name: string) => void): void {
  const route = useRoute();
  const key = listUrlKey(definition, OPEN_VIEW_KEY);
  // After the URL's own query has reached the list (`useUrlState`), so the view goes on top of it.
  watch(
    [() => route.query[key], views.ready],
    ([name, ready]) => {
      if (typeof name !== "string" || !ready || views.kind(name) !== "view") return;
      const next = views.query(name);
      if (next !== undefined) apply(next, name);
    },
    { immediate: true, flush: "post" },
  );
}

/** The changes from the active view, and the view a pin opens by the URL. */
function openedApi<R>(
  context: { definition: ListDefinition<R>; views: SavedViews; state: ViewState; activeView: Ref<string | null> },
  apply: (next: ListQuery, name: string | null) => void,
): Pick<ListViews, "changes" | "modified" | "revertActiveView" | "showsOpenedView"> {
  const changed = changesApi(context, apply);
  openViewFromUrl(context.definition, context.views, apply);
  const { activeView } = context;
  return { ...changed, showsOpenedView: (name) => activeView.value !== null && activeView.value === name && !changed.modified.value };
}

/**
 * Saved views, the per-user default and the "dropped filters" notice of one list. Applying a view checks it against
 * the definition: what is no longer accepted is left out and counted, never silently, and the stored view is untouched.
 */
export function useListViews<R>(definition: ListDefinition<R>, state: ViewState, store?: SavedViewsStore): ListViews {
  const { query, prefs, autoRefresh } = state;
  const views = useSavedViews(definition.id, store);
  const dropped = ref<DroppedNotice | null>(null);
  const activeView = ref<string | null>(null);

  function apply(next: ListQuery, name: string | null): void {
    // A saved filter brings its search and filters only: the sort, the layout and the active view stay.
    const filtersOnly = name !== null && views.kind(name) === "filters";
    const count = applyQuery(definition, query, { next, keepSort: filtersOnly });
    dropped.value = name !== null && count > 0 ? { view: name, count } : null;
    if (filtersOnly) return;
    const layout = name === null ? undefined : views.layout(name);
    if (layout !== undefined) applyViewLayout(definition, state, layout);
    activeView.value = name;
  }

  const target = (): ListQuery => views.defaultQuery() ?? defaultListQuery(definition);
  applyInitial(definition, { views, query }, apply);
  const share = shareApi({ definition, views, query, prefs, autoRefresh, activeView });
  const guarded = guardedViews(definition, views, { prefs, activeView, autoRefresh, dropped, sharedView: share.sharedView });

  return {
    views: guarded,
    applyView(name) {
      const next = views.query(name);
      if (next !== undefined) apply(next, name);
    },
    resetToDefault() {
      resetLayout(definition, state);
      apply(target(), views.defaultName.value);
    },
    canResetToDefault: computed(() => awayFromDefault({ definition, views, query, prefs }, target())),
    ...share,
    dropped,
    updateDroppedView() {
      // Another user's view is never written; the notice only closes.
      if (dropped.value !== null && !views.readOnly(dropped.value.view)) resaveClean(definition, views, dropped.value.view);
      dropped.value = null;
    },
    dismissDropped() {
      dropped.value = null;
    },
    activeView,
    ...openedApi({ definition, views, state, activeView }, apply),
    updateActiveView() {
      if (activeView.value !== null && !views.readOnly(activeView.value)) guarded.save(activeView.value, query);
    },
  };
}
