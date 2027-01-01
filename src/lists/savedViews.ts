import { ref, type Ref } from "vue";

import type { ListQuery } from "./listDefinition";
import type { SavedLayoutOptions } from "./listLayouts";
import type { ViewMode } from "./listPrefs";
import { readJson, writeJson, type KeyValueStorage } from "./storage";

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

export interface SavedView {
  name: string;
  /** Absent means `"view"` (and in everything saved before saved filters existed). */
  kind?: SavedViewKind;
  /** Absent in views saved before layouts were kept, and always in a saved filter; applying leaves the layout as it is. */
  layout?: SavedLayout;
  /** Search, sort and filters; the page is never saved. A saved filter keeps `sort: null` and ignores it. */
  query: Omit<ListQuery, "page">;
  /** The share target (`ViewShareTarget.value`) that may see this view, read-only; absent: private. */
  sharedWith?: string;
  /**
   * Set by the app's store on a view another user shared, to that user's name: the view is read-only here (no rename,
   * overwrite, delete or scope change). Never set on the user's own views.
   */
  owner?: string;
}

/** Whom a view can be shared with, supplied by the app ("team", "Everyone in Sales"); the store enforces it. */
export interface ViewShareTarget {
  value: string;
  label: string;
}

/** Puts a removed view back; false when a view of that name exists by now (or it was restored already). */
export type RestoreView = () => boolean;

/** The default view moved from `from` (removed) to `to`. */
export interface DefaultChange {
  from: string;
  to: string;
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

/** A plain-data copy: a reactive proxy cannot be structuredClone-d. */
function plain<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T; // reason: the value is JSON data typed by the caller
}

/** A value now, or later from a server. */
export type MaybePromise<T> = T | PromiseLike<T>;

function isPromiseLike<T>(value: MaybePromise<T>): value is PromiseLike<T> {
  return typeof value === "object" && value !== null && "then" in value && typeof value.then === "function";
}

/**
 * What a store's `write` may return: nothing (last write wins), or `{ version }`, which the composable passes back
 * on the next write so the server can refuse a stale one (another device changed the list) by throwing.
 */
export type StoreWriteResult = { version?: string | undefined } | void;

/** The version a store's write returned, if any. */
export function versionOf(result: unknown): string | undefined {
  return typeof result === "object" && result !== null && "version" in result && typeof result.version === "string" ? result.version : undefined;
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
export interface SavedViewsStore {
  read: (id: string) => MaybePromise<SavedView[]>;
  write: (id: string, views: SavedView[], version?: string) => MaybePromise<StoreWriteResult>;
  /** The name of this user's default view, or null. A store without it keeps no default. */
  readDefault?: (id: string) => MaybePromise<string | null>;
  /** Set the default view's name, or null to clear it. */
  writeDefault?: (id: string, name: string | null) => MaybePromise<void>;
}

/** A store that answers at once, like the browser's: what `browserSavedViewsStore` returns. */
export interface SyncSavedViewsStore extends SavedViewsStore {
  read: (id: string) => SavedView[];
  write: (id: string, views: SavedView[]) => void;
  readDefault: (id: string) => string | null;
  writeDefault: (id: string, name: string | null) => void;
}

/** The default store: this browser's localStorage (or the given storage), never throwing. */
export function browserSavedViewsStore(storage?: KeyValueStorage): SyncSavedViewsStore {
  return {
    read(id) {
      const stored = readJson(KEY_PREFIX + id, storage);
      return Array.isArray(stored) ? stored.filter(isView) : [];
    },
    write(id, views) {
      writeJson(KEY_PREFIX + id, views, storage);
    },
    readDefault(id) {
      const stored = readJson(DEFAULT_PREFIX + id, storage);
      return typeof stored === "string" ? stored : null;
    },
    writeDefault(id, name) {
      writeJson(DEFAULT_PREFIX + id, name, storage);
    },
  };
}

/** The search and filters of a query, with no sort: what a saved filter keeps. */
function filtersPart(query: Omit<ListQuery, "page">): Omit<ListQuery, "page"> {
  const part: Omit<ListQuery, "page"> = { q: query.q, sort: null, filters: query.filters };
  if (query.qIn !== undefined) part.qIn = query.qIn;
  if (query.exclude !== undefined) part.exclude = query.exclude;
  return part;
}

/**
 * Runs the store's writes. A synchronous store is called directly, as before (a throw reaches the caller); once a
 * write returned a promise, later writes wait for the earlier ones, so they land in order, and failures go to `error`.
 */
function writer(error: Ref<unknown>): (kind: WriteKind, call: () => MaybePromise<unknown>, refused?: () => MaybePromise<void>) => void {
  let chain: Promise<unknown> | null = null;
  // Each kind keeps its own failure: a good default write says nothing about a failed save of the list.
  const failures = new Map<WriteKind, unknown>();
  return (kind, call, refused) => {
    const done = (): void => {
      failures.delete(kind);
      error.value = [...failures.values()].at(-1) ?? null;
    };
    // The chain waits for what `refused` does, so the next write sees its result.
    const failed = (reason: unknown): MaybePromise<void> => {
      failures.delete(kind);
      failures.set(kind, reason);
      error.value = reason;
      return refused?.();
    };
    if (chain !== null) {
      // A dropped write says nothing about the store: the earlier failure stays.
      chain = chain.then(call).then((result) => {
        if (result !== DROPPED) done();
      }, failed);
      return;
    }
    const result = call();
    if (isPromiseLike(result)) chain = Promise.resolve(result).then(done, failed);
  };
}

type WriteKind = "views" | "default";

/** What a queued write answers when it was not sent. */
const DROPPED = Symbol("dropped");

/** `next` over `old` under the same name: the sharing stays. */
function keepScope(old: SavedView | undefined, next: SavedView): SavedView {
  return old?.sharedWith === undefined || next.sharedWith !== undefined ? next : { ...next, sharedWith: old.sharedWith };
}

/**
 * The views read from the store merged with what the user did while it was reading: the user's changes win, in the
 * stored place; new ones go to the end.
 */
function merged(loaded: SavedView[], local: SavedView[], removed: Set<string>): SavedView[] {
  const own = new Map(local.map((view) => [view.name, view]));
  const stored = loaded
    .filter((view) => isView(view) && !removed.has(view.name))
    .map((view) => {
      const mine = own.get(view.name);
      own.delete(view.name);
      return mine === undefined ? view : keepScope(view, mine);
    });
  return [...stored, ...own.values()];
}

/** Another user's shared view. */
function isForeign(view: SavedView | undefined): boolean {
  return typeof view?.owner === "string" && view.owner !== "";
}

/** True when `name` is a saved view (not a saved filter): only a view can be the default. */
function isViewName(views: SavedView[], name: string | null): boolean {
  return views.some((view) => view.name === name && view.kind !== "filters");
}

/** One list's saved views in memory, and what an async read left to do. */
interface ViewsState {
  views: Ref<SavedView[]>;
  defaultName: Ref<string | null>;
  defaultChange: Ref<DefaultChange | null>;
  ready: Ref<boolean>;
  error: Ref<unknown>;
  /** Names removed while an async read runs, so the read does not bring them back. */
  removed: Set<string>;
  /** What changed while an async read runs: written once it is in. */
  pending: { views: boolean; default: boolean };
  /** After a failed read nothing is written: the store's list is unknown, and writing would replace it. */
  readFailed: boolean;
}

interface Persist {
  persist: () => void;
  persistDefault: (name: string | null) => void;
}

/** What the writes know of the store's list. */
interface StoreSeen {
  /** The version the store's last write returned; passed back on the next write, dropped by a re-read. */
  version: string | undefined;
  /** Counts the re-reads: a write queued from a list that a re-read has replaced is not sent over the store. */
  generation: number;
}

/** After a refused write: the store's list replaces the one in memory. */
async function reread(read: () => MaybePromise<SavedView[]>, state: ViewsState, seen: StoreSeen): Promise<void> {
  try {
    const list = await read();
    if (!Array.isArray(list)) return;
    state.views.value = list;
    seen.version = undefined;
    seen.generation += 1;
  } catch {
    // The old version stays, so a stale write is refused again and reads again.
  }
}

/** Writes to the store: at once when it has read, after the read while it reads, never after a failed read. */
function persister(id: string, store: SavedViewsStore, state: ViewsState): Persist {
  const write = writer(state.error);
  const seen: StoreSeen = { version: undefined, generation: 0 };
  const keep = (result: StoreWriteResult): void => {
    seen.version = versionOf(result) ?? seen.version;
  };
  return {
    persist() {
      if (state.readFailed) return;
      if (!state.ready.value) {
        state.pending.views = true;
        return;
      }
      const snapshot = state.views.value;
      const queuedAt = seen.generation;
      let sent: string | undefined;
      write(
        "views",
        () => {
          if (queuedAt !== seen.generation) return DROPPED;
          sent = seen.version;
          const result = store.write(id, snapshot, sent);
          if (isPromiseLike(result)) return Promise.resolve(result).then(keep);
          keep(result);
          return result;
        },
        // Only a refused versioned write re-reads; without versions the views stay in memory, as before.
        () => (sent === undefined ? undefined : reread(() => store.read(id), state, seen)),
      );
    },
    persistDefault(name) {
      if (state.readFailed) return;
      if (!state.ready.value) {
        state.pending.default = true;
        return;
      }
      const save = store.writeDefault;
      if (save !== undefined) write("default", () => save(id, name));
    },
  };
}

/** An async read: merge what it brings with what the user did meanwhile, then write what waited for it. */
function load(state: ViewsState, out: Persist, reads: [MaybePromise<SavedView[]>, MaybePromise<string | null>]): void {
  void Promise.all(reads).then(
    ([loaded, stored]) => {
      state.views.value = merged(Array.isArray(loaded) ? loaded : [], state.views.value, state.removed);
      if (!state.pending.default) state.defaultName.value = isViewName(state.views.value, stored) ? stored : null;
      state.ready.value = true;
      if (state.pending.views) out.persist();
      if (state.pending.default) out.persistDefault(state.defaultName.value);
      ensureDefault(state, out);
    },
    (reason: unknown) => {
      state.readFailed = true;
      state.error.value = reason;
      state.ready.value = true;
    },
  );
}

/** A view that may become the default without being asked: the user's own, not a saved filter. */
const isOwnView = (view: SavedView): boolean => view.kind !== "filters" && !isForeign(view);

/**
 * The rule "with a view there is a default": when none is set, the first own view (not a saved filter) in the user's
 * order becomes it. Does nothing before the read ends or after it failed (the store's real list is unknown then).
 */
function ensureDefault(state: ViewsState, out: Persist): void {
  if (!state.ready.value || state.readFailed || state.defaultName.value !== null) return;
  const first = state.views.value.find(isOwnView);
  if (first === undefined) return;
  state.defaultName.value = first.name;
  out.persistDefault(first.name);
}

/** Read the store: a synchronous store fills the state at once, an async one when its read resolves. */
function open(id: string, store: SavedViewsStore): { state: ViewsState; out: Persist } {
  const read = store.read(id);
  const readDefault = store.readDefault?.(id) ?? null;
  const state: ViewsState = {
    views: ref<SavedView[]>(isPromiseLike(read) ? [] : read),
    defaultName: ref<string | null>(null),
    defaultChange: ref<DefaultChange | null>(null),
    ready: ref(false),
    error: ref<unknown>(null),
    removed: new Set<string>(),
    pending: { views: false, default: false },
    readFailed: false,
  };
  const out = persister(id, store, state);
  if (!isPromiseLike(read) && !isPromiseLike(readDefault)) {
    state.defaultName.value = isViewName(read, readDefault) ? readDefault : null;
    state.ready.value = true;
    ensureDefault(state, out);
  } else {
    load(state, out, [read, readDefault]);
  }
  return { state, out };
}

/** `list` with `view` inserted at `index` (clamped to the list). */
function inserted(list: SavedView[], index: number, view: SavedView): SavedView[] {
  const next = [...list];
  next.splice(index, 0, view);
  return next;
}

/** The first of "name", "name 2", "name 3", ... that no view has. */
function freeName(list: SavedView[], wanted: string): string {
  const taken = new Set(list.map((view) => view.name));
  let name = wanted;
  for (let count = 2; taken.has(name); count += 1) name = `${wanted} ${String(count)}`;
  return name;
}

/** Take a view out, and hand back how to put it in the same place (and make it the default again). */
function removal(state: ViewsState, out: Persist, name: string): RestoreView | null {
  const { views, defaultName, defaultChange } = state;
  const index = views.value.findIndex((view) => view.name === name);
  const view = views.value[index];
  if (view === undefined || isForeign(view)) return null;
  views.value = views.value.filter((candidate) => candidate !== view);
  if (!state.ready.value) state.removed.add(name);
  out.persist();
  defaultChange.value = null;
  const wasDefault = defaultName.value === name;
  if (wasDefault) {
    // The first own view left in the user's order takes over.
    defaultName.value = null;
    out.persistDefault(null);
    ensureDefault(state, out);
    // `ensureDefault` sets the name again; the type checker still sees the null above.
    const next = defaultName.value as string | null;
    if (next !== null) defaultChange.value = { from: name, to: next };
  }
  let done = false;
  return () => {
    if (done || views.value.some((candidate) => candidate.name === name)) return false;
    done = true;
    views.value = inserted(views.value, index, view);
    state.removed.delete(name);
    out.persist();
    defaultChange.value = null;
    if (wasDefault) {
      defaultName.value = name;
      out.persistDefault(name);
    } else ensureDefault(state, out);
    return true;
  };
}

/** `list` with the view at `at` replaced by `view`. */
const replaced = (list: SavedView[], at: number, view: SavedView): SavedView[] => list.map((old, index) => (index === at ? view : old));

/** Give an own view a new, free name; the default follows it. False when that cannot be done. */
function renameView(state: ViewsState, out: Persist, change: { name: string; wanted: string }): boolean {
  const { views, defaultName } = state;
  const { name } = change;
  const next = change.wanted.trim();
  const at = views.value.findIndex((view) => view.name === name);
  const view = views.value[at];
  if (view === undefined || isForeign(view) || next === "") return false;
  if (next === name) return true;
  // Saved filters share the names: `isViewName` would let one be taken over.
  if (views.value.some((other) => other.name === next)) return false;
  views.value = replaced(views.value, at, { ...view, name: next });
  if (!state.ready.value) state.removed.add(name);
  state.removed.delete(next);
  out.persist();
  if (defaultName.value === name) {
    defaultName.value = next;
    out.persistDefault(next);
  }
  return true;
}

/** Organise the views: rename, reorder, copy and share. Another user's view is only moved or copied. */
function organise(state: ViewsState, out: Persist): Pick<SavedViews, "rename" | "move" | "duplicate" | "setScope"> {
  const { views } = state;
  const indexOf = (name: string): number => views.value.findIndex((view) => view.name === name);
  return {
    rename: (name, wanted) => renameView(state, out, { name, wanted }),
    move(name, direction) {
      const at = indexOf(name);
      const to = direction === "up" ? at - 1 : at + 1;
      const view = views.value[at];
      if (view === undefined || to < 0 || to >= views.value.length) return;
      views.value = inserted(views.value.filter((candidate) => candidate !== view), to, view);
      out.persist();
    },
    duplicate(name, copyName) {
      const at = indexOf(name);
      const view = views.value[at];
      if (view === undefined) return null;
      const copy = plain(view);
      delete copy.owner;
      delete copy.sharedWith;
      copy.name = freeName(views.value, copyName.trim() === "" ? name : copyName.trim());
      views.value = inserted(views.value, at + 1, copy);
      state.removed.delete(copy.name);
      out.persist();
      ensureDefault(state, out);
      return copy.name;
    },
    setScope(name, target) {
      const at = indexOf(name);
      const view = views.value[at];
      if (view === undefined || isForeign(view)) return;
      const next = { ...view };
      if (target === null) delete next.sharedWith;
      else next.sharedWith = target;
      views.value = replaced(views.value, at, next);
      out.persist();
    },
  };
}

/** The changes: save a view or a filter, remove one, set the default. */
function changes(state: ViewsState, out: Persist): Pick<SavedViews, "save" | "saveFilters" | "remove" | "setDefault"> {
  const { views, defaultName } = state;
  const put = (next: SavedView): void => {
    const at = views.value.findIndex((view) => view.name === next.name);
    const old = views.value[at];
    if (isForeign(old)) throw new Error(`"${next.name}" is a shared view of ${String(old?.owner)}: save under another name`);
    views.value = old === undefined ? [...views.value, next] : views.value.map((view, index) => (index === at ? keepScope(old, next) : view));
    state.removed.delete(next.name);
    if (next.kind === "filters" && defaultName.value === next.name) {
      defaultName.value = null;
      out.persistDefault(null);
    }
    out.persist();
    ensureDefault(state, out);
  };
  return {
    setDefault(name) {
      if (name === null ? views.value.some(isOwnView) : !isViewName(views.value, name)) return;
      state.defaultChange.value = null;
      defaultName.value = name;
      out.persistDefault(name);
    },
    save(name, query, layout) {
      const trimmed = name.trim();
      if (trimmed === "") return;
      const { page: _page, ...rest } = query;
      put(layout === undefined ? { name: trimmed, query: plain(rest) } : { name: trimmed, query: plain(rest), layout: plain(layout) });
    },
    saveFilters(name, query) {
      const trimmed = name.trim();
      if (trimmed !== "") put({ name: trimmed, kind: "filters", query: plain(filtersPart(query)) });
    },
    remove: (name) => removal(state, out, name),
  };
}

/** Named filter sets for one list, remembered in this browser (`id` is the definition's id) or in the given store. */
export function useSavedViews(id: string, storageOrStore?: KeyValueStorage | SavedViewsStore): SavedViews {
  const store = storageOrStore !== undefined && "read" in storageOrStore ? storageOrStore : browserSavedViewsStore(storageOrStore);
  const { state, out } = open(id, store);
  const { views, defaultName, defaultChange, ready, error } = state;
  const find = (name: string): SavedView | undefined => views.value.find((candidate) => candidate.name === name);
  const queryOf = (name: string): ListQuery | undefined => {
    const view = find(name);
    return view === undefined ? undefined : { page: 1, ...plain(view.query) };
  };
  return {
    views,
    defaultName,
    defaultChange,
    dismissDefaultChange: () => {
      defaultChange.value = null;
    },
    ready,
    error,
    ...changes(state, out),
    ...organise(state, out),
    readOnly: (name) => isForeign(find(name)),
    defaultQuery() {
      return defaultName.value === null ? undefined : queryOf(defaultName.value);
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
