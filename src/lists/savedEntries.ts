// Named entries a person saves (list views, dashboards): their order, the default, sharing and the writes to a store.
// What an entry holds is the caller's; only the name and the sharing fields are read here.
import { ref, type Ref } from "vue";

import { readJson, writeJson, type KeyValueStorage } from "./storage";
import { UserFacingError } from "./userError";

/** What every saved entry has. */
export interface SavedEntry {
  name: string;
  /** The share target (`ViewShareTarget.value`) that may see this entry, read-only; absent: private. */
  sharedWith?: string;
  /**
   * Set by the app's store on an entry another user shared, to that user's name: the entry is read-only here (no rename,
   * overwrite, delete or scope change). Never set on the user's own entries.
   */
  owner?: string;
}

/** Puts a removed view back; false when a view of that name exists by now (or it was restored already). */
export type RestoreView = () => boolean;

/** The default view moved from `from` (removed) to `to`. */
export interface DefaultChange {
  from: string;
  to: string;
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

/** Where saved entries live: this browser (`browserEntriesStore`) or the app's server. */
export interface SavedEntriesStore<E extends SavedEntry> {
  read: (id: string) => MaybePromise<E[]>;
  write: (id: string, entries: E[], version?: string) => MaybePromise<StoreWriteResult>;
  /** The name of this user's default entry, or null. A store without it keeps no default. */
  readDefault?: (id: string) => MaybePromise<string | null>;
  /** Set the default entry's name, or null to clear it. */
  writeDefault?: (id: string, name: string | null) => MaybePromise<void>;
}

/** A store that answers at once, like the browser's. */
export interface SyncSavedEntriesStore<E extends SavedEntry> extends SavedEntriesStore<E> {
  read: (id: string) => E[];
  write: (id: string, entries: E[]) => void;
  readDefault: (id: string) => string | null;
  writeDefault: (id: string, name: string | null) => void;
}

/** What one kind of entry (a view, a dashboard) decides for itself. */
export interface EntryRules<E extends SavedEntry> {
  /** What is read from a store: anything else is ignored. */
  accepts: (value: unknown) => value is E;
  /** Only such an entry may be the default. */
  canBeDefault: (entry: E) => boolean;
  /** For the error of saving over another user's entry: "view", "dashboard". */
  noun: string;
}

/** The store in this browser's localStorage (or the given storage), never throwing. */
export function browserEntriesStore<E extends SavedEntry>(
  keys: { entries: string; default: string },
  accepts: EntryRules<E>["accepts"],
  storage?: KeyValueStorage,
): SyncSavedEntriesStore<E> {
  return {
    read(id) {
      const stored = readJson(keys.entries + id, storage);
      return Array.isArray(stored) ? stored.filter(accepts) : [];
    },
    write(id, entries) {
      writeJson(keys.entries + id, entries, storage);
    },
    readDefault(id) {
      const stored = readJson(keys.default + id, storage);
      return typeof stored === "string" ? stored : null;
    },
    writeDefault(id, name) {
      writeJson(keys.default + id, name, storage);
    },
  };
}

/** A plain-data copy: a reactive proxy cannot be structuredClone-d. */
export function plain<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T; // reason: the value is JSON data typed by the caller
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

type WriteKind = "entries" | "default";

/** What a queued write answers when it was not sent. */
const DROPPED = Symbol("dropped");

/** `next` over `old` under the same name: the sharing stays. */
function keepScope<E extends SavedEntry>(old: E | undefined, next: E): E {
  return old?.sharedWith === undefined || next.sharedWith !== undefined ? next : { ...next, sharedWith: old.sharedWith };
}

/**
 * The entries read from the store merged with what the user did while it was reading: the user's changes win, in the
 * stored place; new ones go to the end.
 */
function merged<E extends SavedEntry>(loaded: E[], local: E[], state: EntriesState<E>): E[] {
  const own = new Map(local.map((entry) => [entry.name, entry]));
  const stored = loaded
    .filter((entry) => state.rules.accepts(entry) && !state.removed.has(entry.name))
    .map((entry) => {
      const mine = own.get(entry.name);
      own.delete(entry.name);
      return mine === undefined ? entry : keepScope(entry, mine);
    });
  return [...stored, ...own.values()];
}

/** Another user's shared entry. */
function isForeign(entry: SavedEntry | undefined): boolean {
  return typeof entry?.owner === "string" && entry.owner !== "";
}

/** True when `name` is an entry that may be the default. */
function isDefaultable<E extends SavedEntry>(state: EntriesState<E>, name: string | null): boolean {
  return state.entries.value.some((entry) => entry.name === name && state.rules.canBeDefault(entry));
}

/** One list of entries in memory, and what an async read left to do. */
interface EntriesState<E extends SavedEntry> {
  rules: EntryRules<E>;
  entries: Ref<E[]>;
  defaultName: Ref<string | null>;
  defaultChange: Ref<DefaultChange | null>;
  ready: Ref<boolean>;
  error: Ref<unknown>;
  /** Names removed while an async read runs, so the read does not bring them back. */
  removed: Set<string>;
  /** What changed while an async read runs: written once it is in. */
  pending: { entries: boolean; default: boolean };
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
async function reread<E extends SavedEntry>(read: () => MaybePromise<E[]>, state: EntriesState<E>, seen: StoreSeen): Promise<void> {
  try {
    const list = await read();
    if (!Array.isArray(list)) return;
    state.entries.value = list;
    seen.version = undefined;
    seen.generation += 1;
  } catch {
    // The old version stays, so a stale write is refused again and reads again.
  }
}

/** Writes to the store: at once when it has read, after the read while it reads, never after a failed read. */
function persister<E extends SavedEntry>(id: string, store: SavedEntriesStore<E>, state: EntriesState<E>): Persist {
  const write = writer(state.error);
  const seen: StoreSeen = { version: undefined, generation: 0 };
  const keep = (result: StoreWriteResult): void => {
    seen.version = versionOf(result) ?? seen.version;
  };
  return {
    persist() {
      if (state.readFailed) return;
      if (!state.ready.value) {
        state.pending.entries = true;
        return;
      }
      const snapshot = state.entries.value;
      const queuedAt = seen.generation;
      let sent: string | undefined;
      write(
        "entries",
        () => {
          if (queuedAt !== seen.generation) return DROPPED;
          sent = seen.version;
          const result = store.write(id, snapshot, sent);
          if (isPromiseLike(result)) return Promise.resolve(result).then(keep);
          keep(result);
          return result;
        },
        // Only a refused versioned write re-reads; without versions the entries stay in memory, as before.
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
function load<E extends SavedEntry>(state: EntriesState<E>, out: Persist, reads: [MaybePromise<E[]>, MaybePromise<string | null>]): void {
  void Promise.all(reads).then(
    ([loaded, stored]) => {
      state.entries.value = merged(Array.isArray(loaded) ? loaded : [], state.entries.value, state);
      if (!state.pending.default) state.defaultName.value = isDefaultable(state, stored) ? stored : null;
      state.ready.value = true;
      if (state.pending.entries) out.persist();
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

/** An entry that may become the default without being asked: the user's own, and one that can be the default. */
function isOwn<E extends SavedEntry>(state: EntriesState<E>, entry: E): boolean {
  return state.rules.canBeDefault(entry) && !isForeign(entry);
}

/**
 * The rule "with an entry there is a default": when none is set, the first own one in the user's order becomes it. Does
 * nothing before the read ends or after it failed (the store's real list is unknown then).
 */
function ensureDefault<E extends SavedEntry>(state: EntriesState<E>, out: Persist): void {
  if (!state.ready.value || state.readFailed || state.defaultName.value !== null) return;
  const first = state.entries.value.find((entry) => isOwn(state, entry));
  if (first === undefined) return;
  state.defaultName.value = first.name;
  out.persistDefault(first.name);
}

/** Read the store: a synchronous store fills the state at once, an async one when its read resolves. */
function open<E extends SavedEntry>(id: string, store: SavedEntriesStore<E>, rules: EntryRules<E>): { state: EntriesState<E>; out: Persist } {
  const read = store.read(id);
  const readDefault = store.readDefault?.(id) ?? null;
  const state: EntriesState<E> = {
    rules,
    entries: ref(isPromiseLike(read) ? [] : read) as Ref<E[]>, // reason: ref() cannot unwrap a generic E
    defaultName: ref<string | null>(null),
    defaultChange: ref<DefaultChange | null>(null),
    ready: ref(false),
    error: ref<unknown>(null),
    removed: new Set<string>(),
    pending: { entries: false, default: false },
    readFailed: false,
  };
  const out = persister(id, store, state);
  if (!isPromiseLike(read) && !isPromiseLike(readDefault)) {
    state.defaultName.value = isDefaultable(state, readDefault) ? readDefault : null;
    state.ready.value = true;
    ensureDefault(state, out);
  } else {
    load(state, out, [read, readDefault]);
  }
  return { state, out };
}

/** `list` with `entry` inserted at `index` (clamped to the list). */
function inserted<E>(list: E[], index: number, entry: E): E[] {
  const next = [...list];
  next.splice(index, 0, entry);
  return next;
}

/** The first of "name", "name 2", "name 3", ... that no entry has. */
function freeName(list: SavedEntry[], wanted: string): string {
  const taken = new Set(list.map((entry) => entry.name));
  let name = wanted;
  for (let count = 2; taken.has(name); count += 1) name = `${wanted} ${String(count)}`;
  return name;
}

/** Take an entry out, and hand back how to put it in the same place (and make it the default again). */
function removal<E extends SavedEntry>(state: EntriesState<E>, out: Persist, name: string): RestoreView | null {
  const { entries, defaultName, defaultChange } = state;
  const index = entries.value.findIndex((entry) => entry.name === name);
  const entry = entries.value[index];
  if (entry === undefined || isForeign(entry)) return null;
  entries.value = entries.value.filter((candidate) => candidate !== entry);
  if (!state.ready.value) state.removed.add(name);
  out.persist();
  defaultChange.value = null;
  const wasDefault = defaultName.value === name;
  if (wasDefault) {
    // The first own entry left in the user's order takes over.
    defaultName.value = null;
    out.persistDefault(null);
    ensureDefault(state, out);
    // `ensureDefault` sets the name again; the type checker still sees the null above.
    const next = defaultName.value as string | null; // reason: ensureDefault may have set it
    if (next !== null) defaultChange.value = { from: name, to: next };
  }
  let done = false;
  return () => {
    if (done || entries.value.some((candidate) => candidate.name === name)) return false;
    done = true;
    entries.value = inserted(entries.value, index, entry);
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

/** `list` with the entry at `at` replaced by `entry`. */
const replaced = <E>(list: E[], at: number, entry: E): E[] => list.map((old, index) => (index === at ? entry : old));

/** Give an own entry a new, free name; the default follows it. False when that cannot be done. */
function renameEntry<E extends SavedEntry>(state: EntriesState<E>, out: Persist, change: { name: string; wanted: string }): boolean {
  const { entries, defaultName } = state;
  const { name } = change;
  const next = change.wanted.trim();
  const at = entries.value.findIndex((entry) => entry.name === name);
  const entry = entries.value[at];
  if (entry === undefined || isForeign(entry) || next === "") return false;
  if (next === name) return true;
  // Every entry shares the names, one that cannot be the default too.
  if (entries.value.some((other) => other.name === next)) return false;
  entries.value = replaced(entries.value, at, { ...entry, name: next });
  if (!state.ready.value) state.removed.add(name);
  state.removed.delete(next);
  out.persist();
  if (defaultName.value === name) {
    defaultName.value = next;
    out.persistDefault(next);
  }
  return true;
}

export interface SavedEntries<E extends SavedEntry> {
  entries: Ref<E[]>;
  defaultName: Ref<string | null>;
  defaultChange: Ref<DefaultChange | null>;
  dismissDefaultChange: () => void;
  ready: Ref<boolean>;
  error: Ref<unknown>;
  find: (name: string) => E | undefined;
  /** Add the entry, or replace the one of its name where it stands, keeping its sharing. Throws for a foreign name. */
  put: (entry: E) => void;
  remove: (name: string) => RestoreView | null;
  rename: (name: string, next: string) => boolean;
  move: (name: string, direction: "up" | "down") => void;
  duplicate: (name: string, copyName: string) => string | null;
  setScope: (name: string, target: string | null) => void;
  readOnly: (name: string) => boolean;
  setDefault: (name: string | null) => void;
}

/** Organise the entries: rename, reorder, copy and share. Another user's entry is only moved or copied. */
function organise<E extends SavedEntry>(state: EntriesState<E>, out: Persist): Pick<SavedEntries<E>, "rename" | "move" | "duplicate" | "setScope"> {
  const { entries } = state;
  const indexOf = (name: string): number => entries.value.findIndex((entry) => entry.name === name);
  return {
    rename: (name, wanted) => renameEntry(state, out, { name, wanted }),
    move(name, direction) {
      const at = indexOf(name);
      const to = direction === "up" ? at - 1 : at + 1;
      const entry = entries.value[at];
      if (entry === undefined || to < 0 || to >= entries.value.length) return;
      entries.value = inserted(
        entries.value.filter((candidate) => candidate !== entry),
        to,
        entry,
      );
      out.persist();
    },
    duplicate(name, copyName) {
      const at = indexOf(name);
      const entry = entries.value[at];
      if (entry === undefined) return null;
      const copy = plain(entry);
      delete copy.owner;
      delete copy.sharedWith;
      copy.name = freeName(entries.value, copyName.trim() === "" ? name : copyName.trim());
      entries.value = inserted(entries.value, at + 1, copy);
      state.removed.delete(copy.name);
      out.persist();
      ensureDefault(state, out);
      return copy.name;
    },
    setScope(name, target) {
      const at = indexOf(name);
      const entry = entries.value[at];
      if (entry === undefined || isForeign(entry)) return;
      const next = { ...entry };
      if (target === null) delete next.sharedWith;
      else next.sharedWith = target;
      entries.value = replaced(entries.value, at, next);
      out.persist();
    },
  };
}

/** The changes: save, remove, set the default. */
function changes<E extends SavedEntry>(state: EntriesState<E>, out: Persist): Pick<SavedEntries<E>, "put" | "remove" | "setDefault"> {
  const { entries, defaultName } = state;
  return {
    setDefault(name) {
      if (name === null ? entries.value.some((entry) => isOwn(state, entry)) : !isDefaultable(state, name)) return;
      state.defaultChange.value = null;
      defaultName.value = name;
      out.persistDefault(name);
    },
    put(next) {
      const at = entries.value.findIndex((entry) => entry.name === next.name);
      const old = entries.value[at];
      if (isForeign(old)) throw new UserFacingError(`"${next.name}" is a shared ${state.rules.noun} of ${String(old?.owner)}: save under another name`);
      entries.value = old === undefined ? [...entries.value, next] : entries.value.map((entry, index) => (index === at ? keepScope(old, next) : entry));
      state.removed.delete(next.name);
      if (!state.rules.canBeDefault(next) && defaultName.value === next.name) {
        defaultName.value = null;
        out.persistDefault(null);
      }
      out.persist();
      ensureDefault(state, out);
    },
    remove: (name) => removal(state, out, name),
  };
}

/** The saved entries of one list or page (`id`) in the given store. */
export function useSavedEntries<E extends SavedEntry>(id: string, store: SavedEntriesStore<E>, rules: EntryRules<E>): SavedEntries<E> {
  const { state, out } = open(id, store, rules);
  const { entries, defaultName, defaultChange, ready, error } = state;
  const find = (name: string): E | undefined => entries.value.find((candidate) => candidate.name === name);
  return {
    entries,
    defaultName,
    defaultChange,
    dismissDefaultChange: () => {
      defaultChange.value = null;
    },
    ready,
    error,
    find,
    ...changes(state, out),
    ...organise(state, out),
    readOnly: (name) => isForeign(find(name)),
  };
}
