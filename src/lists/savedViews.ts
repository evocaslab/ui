import type { Ref } from "vue";

import type { ListQuery } from "./listDefinition";
import type { SavedLayoutOptions } from "./listLayouts";
import type { ViewMode } from "./listPrefs";
import {
  browserEntriesStore,
  plain,
  useSavedEntries,
  type DefaultChange,
  type RestoreView,
  type SavedEntriesStore,
  type SavedEntry,
  type SyncSavedEntriesStore,
} from "./savedEntries";
import type { KeyValueStorage } from "./storage";

export type { DefaultChange, MaybePromise, RestoreView, StoreWriteResult } from "./savedEntries";
export { versionOf } from "./savedEntries";

/** Bump when the stored shape changes; old keys are then ignored, not migrated. */
const KEY_PREFIX = "ui.list.views.v1.";
const DEFAULT_PREFIX = "ui.list.views.default.v1.";

/** What a view keeps besides the query: the layout and the columns the user chose. */
export interface SavedLayout {
  view: ViewMode;
  hidden: string[];
  order: string[];
  /** Column widths in px; absent when none was set (and in views saved before widths were kept). */
  widths?: Record<string, number>;
  /**
   * The values of the settings the layout declares in `definition.layouts` (density, card size, row height); absent
   * without a layout registry and in views saved before it existed (applying such a view leaves them as they are).
   */
  options?: SavedLayoutOptions;
  /**
   * The filter keys the filters panel shows, in order (`ListPrefs.filters`); absent when the user kept the
   * definition's set, and in views saved before it was kept: applying such a view shows every filter.
   */
  filters?: string[];
  /**
   * The auto-refresh interval in seconds (0 is off); absent in views saved before it was kept, and without an
   * interval in the list: applying such a view leaves the user's current interval as it is.
   */
  autoRefresh?: number;
}

/**
 * What a saved entry stands for: a whole `"view"` (search, sort, filters and layout) or only a `"filters"` set
 * (search and filters; applying it keeps the current sort and layout).
 */
export type SavedViewKind = "filters" | "view";

export interface SavedView extends SavedEntry {
  /** Absent means `"view"` (and in everything saved before saved filters existed). */
  kind?: SavedViewKind;
  /** Absent in views saved before layouts were kept, and always in a saved filter; applying leaves the layout as it is. */
  layout?: SavedLayout;
  /** Search, sort and filters; the page is never saved. A saved filter keeps `sort: null` and ignores it. */
  query: Omit<ListQuery, "page">;
}

/** Whom a view can be shared with, supplied by the app ("team", "Everyone in Sales"); the store enforces it. */
export interface ViewShareTarget {
  value: string;
  label: string;
}

export interface SavedViews {
  views: Ref<SavedView[]>;
  /**
   * Save under a name; an existing name is replaced where it stands and keeps its sharing. Throws for the name of
   * another user's view (`readOnly`).
   */
  save: (name: string, query: ListQuery, layout?: SavedLayout) => void;
  /** Save only the search and filters of `query` as a saved filter (`kind: "filters"`); as `save` otherwise. */
  saveFilters: (name: string, query: ListQuery) => void;
  /** Remove a view and return how to put it back; null when nothing was removed (unknown or read-only). */
  remove: (name: string) => RestoreView | null;
  /** Give a view a new name; false for an empty or taken name, an unknown or a read-only view. */
  rename: (name: string, next: string) => boolean;
  /** Move a view one place up or down in the user's order. */
  move: (name: string, direction: "up" | "down") => void;
  /**
   * A private copy right after the view, named `copyName` (numbered when taken); returns the copy's name, or null for
   * an unknown view. Another user's view can be copied too.
   */
  duplicate: (name: string, copyName: string) => string | null;
  /** Share the view with a target, or make it private again (null); ignored for an unknown or read-only view. */
  setScope: (name: string, target: string | null) => void;
  /** True for another user's shared view (`SavedView.owner`). */
  readOnly: (name: string) => boolean;
  /** Name of the default view (applied when the list opens without query keys), or null. */
  defaultName: Ref<string | null>;
  /**
   * Mark a view as the default; an unknown name or a saved filter is ignored. With at least one view of the user's own
   * there is always exactly one default: the first view saved becomes it, and `null` is ignored until none is left.
   * Another user's view can be chosen but never becomes the default by itself.
   */
  setDefault: (name: string | null) => void;
  /**
   * Set when removing the default view made another one the default (the first own view in the user's order): the app
   * shows it, for example as a toast. Cleared by the next change or by `dismissDefaultChange`.
   */
  defaultChange: Ref<DefaultChange | null>;
  dismissDefaultChange: () => void;
  /** The default view's query, or undefined without a default. */
  defaultQuery: () => ListQuery | undefined;
  /** The query a view stands for, from the first page. */
  query: (name: string) => ListQuery | undefined;
  /** The layout a view kept, or undefined. */
  layout: (name: string) => SavedLayout | undefined;
  /** `"filters"` for a saved filter, `"view"` for a view, undefined for an unknown name. */
  kind: (name: string) => SavedViewKind | undefined;
  /** False while an async store is still reading; always true with a synchronous store. */
  ready: Ref<boolean>;
  /** The last failure of an async store's read or write, or null; the views in memory stay as they are. */
  error: Ref<unknown>;
}

function isView(value: unknown): value is SavedView {
  if (typeof value !== "object" || value === null) return false;
  const view = value as Partial<SavedView>;
  const kindOk = view.kind === undefined || view.kind === "filters" || view.kind === "view";
  return typeof view.name === "string" && typeof view.query === "object" && view.query !== null && kindOk;
}

/**
 * Where a list's saved views live. The default keeps them in this browser; an app that wants them on the server
 * (shared across devices) passes its own store. Every method may return a promise: until `read` resolves the list
 * shows no views (`SavedViews.ready` is false), and a failed read or write sets `SavedViews.error` instead of throwing.
 * `write` may return `{ version }` (`StoreWriteResult`): the next write gets it back, and when the store refuses such a
 * versioned write by rejecting, the list is read again so the other device's change shows instead of being lost.
 * With sharing: `read` also returns the views others shared with this user, each with `owner` set; `write` gets the
 * whole list in the user's order, those included. The server keeps only their place: it never lets this user change
 * another's view, and checks `sharedWith` against the targets the user may share with.
 */
export type SavedViewsStore = SavedEntriesStore<SavedView>;

/** A store that answers at once, like the browser's: what `browserSavedViewsStore` returns. */
export type SyncSavedViewsStore = SyncSavedEntriesStore<SavedView>;

/** The default store: this browser's localStorage (or the given storage), never throwing. */
export function browserSavedViewsStore(storage?: KeyValueStorage): SyncSavedViewsStore {
  return browserEntriesStore({ entries: KEY_PREFIX, default: DEFAULT_PREFIX }, isView, storage);
}

/** The search and filters of a query, with no sort: what a saved filter keeps. */
function filtersPart(query: Omit<ListQuery, "page">): Omit<ListQuery, "page"> {
  const part: Omit<ListQuery, "page"> = { q: query.q, sort: null, filters: query.filters };
  if (query.qIn !== undefined) part.qIn = query.qIn;
  if (query.exclude !== undefined) part.exclude = query.exclude;
  return part;
}

/** A saved filter is not a view: it cannot be the default. */
const VIEW_RULES = { accepts: isView, canBeDefault: (view: SavedView): boolean => view.kind !== "filters", noun: "view" };

/** Named filter sets for one list, remembered in this browser (`id` is the definition's id) or in the given store. */
export function useSavedViews(id: string, storageOrStore?: KeyValueStorage | SavedViewsStore): SavedViews {
  const store = storageOrStore !== undefined && "read" in storageOrStore ? storageOrStore : browserSavedViewsStore(storageOrStore);
  const { entries, put, find, ...rest } = useSavedEntries(id, store, VIEW_RULES);
  const queryOf = (name: string): ListQuery | undefined => {
    const view = find(name);
    return view === undefined ? undefined : { page: 1, ...plain(view.query) };
  };
  return {
    ...rest,
    views: entries,
    save(name, query, layout) {
      const trimmed = name.trim();
      if (trimmed === "") return;
      const { page: _page, ...kept } = query;
      put(layout === undefined ? { name: trimmed, query: plain(kept) } : { name: trimmed, query: plain(kept), layout: plain(layout) });
    },
    saveFilters(name, query) {
      const trimmed = name.trim();
      if (trimmed !== "") put({ name: trimmed, kind: "filters", query: plain(filtersPart(query)) });
    },
    defaultQuery() {
      return rest.defaultName.value === null ? undefined : queryOf(rest.defaultName.value);
    },
    layout: (name) => {
      const layout = find(name)?.layout;
      return layout === undefined ? undefined : plain(layout);
    },
    kind: (name) => {
      const view = find(name);
      return view === undefined ? undefined : (view.kind ?? "view");
    },
    query: queryOf,
  };
}
