/**
 * The shell preferences a user keeps: the menu mode and the side the menu sits on. Where they live is the app's choice:
 * `browserShellPrefsStore` keeps them in this browser (and reads the v1 rail key once), an app passes its own
 * `ShellPrefsStore` to keep them per user on the server (shared across devices). Same shape as `PinsStore`.
 */

import { ref, shallowRef, type Ref } from "vue";

import { versionOf, type StoreWriteResult } from "../lists/savedViews";
import { readJson, writeJson, type KeyValueStorage } from "../lists/storage";

type MaybePromise<T> = T | PromiseLike<T>;

/** The four menu modes (the v1 names `expanded` and `rail` are folded into `full` and `compact` before they are stored). */
export type ShellMode = "full" | "compact" | "hover" | "hidden";
export type ShellSide = "start" | "end";

export interface ShellPrefs {
  mode: ShellMode;
  side: ShellSide;
}

/**
 * Where the preferences live. `read` may return a promise and `undefined` (nothing stored yet: the defaults apply).
 * `write` gets the whole value every time and may return `{ version }` (`StoreWriteResult`): the next write gets it
 * back, and when the store refuses such a versioned write by rejecting, the preferences are read again so the other
 * device's change shows.
 */
export interface ShellPrefsStore {
  read: () => MaybePromise<Partial<ShellPrefs> | undefined>;
  write: (prefs: ShellPrefs, version?: string) => MaybePromise<StoreWriteResult>;
}

export const DEFAULT_SHELL_PREFS: Readonly<ShellPrefs> = { mode: "full", side: "start" };

const MODES: readonly string[] = ["full", "compact", "hover", "hidden"];

function isMode(value: unknown): value is ShellMode {
  return typeof value === "string" && MODES.includes(value);
}

/** The valid parts of a stored value, with the v1 names mapped; anything else is dropped. */
function cleaned(value: unknown): Partial<ShellPrefs> {
  if (typeof value !== "object" || value === null) return {};
  const result: Partial<ShellPrefs> = {};
  if ("mode" in value) {
    if (value.mode === "expanded") result.mode = "full";
    else if (value.mode === "rail") result.mode = "compact";
    else if (isMode(value.mode)) result.mode = value.mode;
  }
  if ("side" in value && (value.side === "start" || value.side === "end")) result.side = value.side;
  return result;
}

function isPromiseLike<T>(value: MaybePromise<T>): value is PromiseLike<T> {
  return typeof value === "object" && value !== null && "then" in value && typeof value.then === "function";
}

/** The v1 key's value (`true` rail, `false` expanded, `"hidden"`) as a mode, or undefined when nothing usable is stored. */
function fromV1(value: unknown): ShellMode | undefined {
  if (value === true) return "compact";
  if (value === false) return "full";
  return value === "hidden" ? "hidden" : undefined;
}

/**
 * The default store: this browser's localStorage (or the given storage) under `ui.shell.<key>.v2`, never throwing.
 * The first read without a v2 value takes the mode of the v1 key `ui.rail.<key>.v1` and writes it to v2, so the v1 key
 * is read once (and left alone for an older reader).
 */
export function browserShellPrefsStore(key = "nav", storage?: KeyValueStorage): { read: () => Partial<ShellPrefs> | undefined; write: (prefs: ShellPrefs) => void } {
  const storageKey = `ui.shell.${key}.v2`;
  return {
    read() {
      const stored = readJson(storageKey, storage);
      if (stored !== undefined) return cleaned(stored);
      const migrated = fromV1(readJson(`ui.rail.${key}.v1`, storage));
      if (migrated === undefined) return undefined;
      // Mode only: a side nobody chose is not stored, so the app's own side stays.
      writeJson(storageKey, { mode: migrated }, storage);
      return { mode: migrated };
    },
    write(prefs) {
      writeJson(storageKey, prefs, storage);
    },
  };
}

export interface UseShellPrefs {
  /** The remembered preferences (the defaults until the store's first read is in). */
  prefs: Readonly<Ref<ShellPrefs>>;
  /** False until the store's first read is in. */
  ready: Readonly<Ref<boolean>>;
  /** The last failed read or write, or null; cleared by the next write that succeeds. */
  error: Readonly<Ref<unknown>>;
  /** Change one or both values and write them; ignored until `ready`, a failed write puts back the last accepted value. */
  set: (patch: Partial<ShellPrefs>) => void;
}

/** The store's first read into the refs: a sync store is ready at once, an async one when it answers; a failure is `error`. */
function firstRead(store: ShellPrefsStore, refs: { loaded: (value: Partial<ShellPrefs> | undefined) => void; ready: Ref<boolean>; error: Ref<unknown> }): void {
  const { loaded, ready, error } = refs;
  const done = (): void => void (ready.value = true);
  try {
    const first = store.read();
    if (!isPromiseLike(first)) {
      loaded(first);
      done();
      return;
    }
    Promise.resolve(first).then(
      (value) => {
        loaded(value);
        done();
      },
      (reason: unknown) => {
        error.value = reason;
        done();
      },
    );
  } catch (reason) {
    error.value = reason;
    done();
  }
}

/**
 * The user's shell preferences over a store. A change shows at once and is written in the background, in order; a
 * failed write puts back the last value the store accepted and sets `error`, and a versioned write the store refused
 * reads the stored value again. `defaults` replaces `DEFAULT_SHELL_PREFS` for the values the store does not hold (the
 * shell passes the app's own side).
 */
export function useShellPrefs(store: ShellPrefsStore = browserShellPrefsStore(), defaults: Partial<ShellPrefs> = {}): UseShellPrefs {
  const initial: ShellPrefs = { ...DEFAULT_SHELL_PREFS, ...defaults };
  const prefs = shallowRef<ShellPrefs>(initial);
  const ready = ref(false);
  const error = shallowRef<unknown>(null);
  let accepted: ShellPrefs = prefs.value;
  let version: string | undefined;
  let sent: string | undefined;
  let chain: Promise<void> = Promise.resolve();

  const loaded = (value: Partial<ShellPrefs> | undefined): void => {
    accepted = { ...initial, ...cleaned(value) };
    prefs.value = accepted;
  };
  const refuse = async (reason: unknown): Promise<void> => {
    error.value = reason;
    prefs.value = accepted;
    if (sent === undefined) return;
    // A versioned write refused (stale): show what the store holds now, so another device's change is kept.
    version = undefined;
    await Promise.resolve(store.read()).then(loaded, () => undefined);
  };

  firstRead(store, { loaded, ready, error });

  return {
    prefs,
    ready,
    error,
    set(patch) {
      if (!ready.value) return;
      const next = { ...prefs.value, ...cleaned(patch) };
      if (next.mode === prefs.value.mode && next.side === prefs.value.side) return;
      prefs.value = next;
      chain = chain
        .then(async () => {
          const snapshot = prefs.value;
          sent = version;
          version = versionOf(await store.write({ ...snapshot }, version)) ?? version;
          accepted = snapshot;
          error.value = null;
        })
        .catch(refuse);
    },
  };
}
