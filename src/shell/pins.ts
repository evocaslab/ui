/**
 * Pins: the pages a user keeps one click away (a bar in the top bar or the nav drawer). A pin is a stored location
 * (`encodeLocation`, src/shell/location.ts) with an optional name of the user's own. Where pins live is the app's
 * choice: `browserPinsStore` keeps them in this browser, an app passes its own `PinsStore` to keep them per user on
 * the server (shared across devices).
 */

import { computed, ref, shallowRef, type ComputedRef, type Ref } from "vue";

import { versionOf, type StoreWriteResult } from "../lists/savedViews";
import { readJson, writeJson, type KeyValueStorage } from "../lists/storage";

type MaybePromise<T> = T | PromiseLike<T>;

/** One pin: a stored location and, when the user renamed it, their own label (else the app shows the page's). */
export interface Pin {
  location: string;
  label?: string;
}

/**
 * Where the pins live. Both methods may return a promise: until `read` resolves `usePins` shows no pins (`ready` is
 * false) and ignores changes, and a failed read or write sets `error` instead of throwing. `write` gets the whole list,
 * in order, every time. `write` may return `{ version }` (`StoreWriteResult`): the next write gets it back, and when
 * the store refuses such a versioned write by rejecting, the pins are read again so the other device's change shows
 * (a rejected write without a version puts back the last accepted list, as before).
 */
export interface PinsStore {
  read: () => MaybePromise<Pin[]>;
  write: (pins: Pin[], version?: string) => MaybePromise<StoreWriteResult>;
}

export interface PinsOptions {
  /** The most pins a user keeps; a further pin is refused (`canPinMore` is false). Default: no limit. */
  max?: number;
}

export interface Pins {
  /** The pins in the user's order. */
  pins: Readonly<Ref<readonly Pin[]>>;
  /** False until the store's first read is in. */
  ready: Readonly<Ref<boolean>>;
  /** True while a write to the store runs. */
  busy: Readonly<Ref<boolean>>;
  /** The last failed read or write, or null; cleared by the next write that succeeds. */
  error: Readonly<Ref<unknown>>;
  canPinMore: ComputedRef<boolean>;
  /** The most pins a user may keep (`options.max`), or undefined without a limit. */
  max: number | undefined;
  isPinned: (location: string) => boolean;
  /** Pin the location at the end, or unpin it when it is pinned. False when nothing changed (full, not ready, or the first read failed). */
  toggle: (location: string, label?: string) => boolean;
  /** Set the user's own label; an empty label goes back to the page's. */
  rename: (location: string, label: string) => void;
  move: (location: string, direction: "earlier" | "later") => void;
  remove: (location: string) => void;
  /**
   * The same pin at a new location (a renamed saved view): its place and label stay. Nothing without a pin at `from`;
   * a pin already at `to` is replaced.
   */
  relocate: (from: string, to: string) => void;
}

const DEFAULT_KEY = "ui:pins";

function isPin(value: unknown): value is Pin {
  if (typeof value !== "object" || value === null || !("location" in value) || typeof value.location !== "string") return false;
  return !("label" in value) || value.label === undefined || typeof value.label === "string";
}

function isPromiseLike<T>(value: MaybePromise<T>): value is PromiseLike<T> {
  return typeof value === "object" && value !== null && "then" in value && typeof value.then === "function";
}

/** The default store: this browser's localStorage (or the given storage) under `key`, never throwing. */
export function browserPinsStore(key = DEFAULT_KEY, storage?: KeyValueStorage): { read: () => Pin[]; write: (pins: Pin[]) => void } {
  return {
    read() {
      const stored = readJson(key, storage);
      return Array.isArray(stored) ? stored.filter(isPin) : [];
    },
    write(pins) {
      writeJson(key, pins, storage);
    },
  };
}

/** Every write goes through one chain, so writes reach the store in order; each writes the list as it is then. */
function pinWriter(store: PinsStore, pins: Ref<readonly Pin[]>, error: Ref<unknown>) {
  const pending = ref(0);
  let accepted: readonly Pin[] = [];
  // The version the store's last write returned; passed back on the next write, dropped when a write is refused.
  let version: string | undefined;
  let sent: string | undefined;
  let chain: Promise<void> = Promise.resolve();
  const loaded = (list: readonly Pin[]): void => {
    accepted = list;
    pins.value = list;
  };
  return {
    busy: computed(() => pending.value > 0),
    loaded,
    set(next: readonly Pin[]): void {
      pins.value = next;
      pending.value += 1;
      chain = chain
        .then(async () => {
          const snapshot = pins.value;
          sent = version;
          version = versionOf(await store.write([...snapshot], version)) ?? version;
          accepted = snapshot;
          error.value = null;
        })
        .catch(async (reason: unknown) => {
          error.value = reason;
          pins.value = accepted;
          if (sent === undefined) return;
          // A versioned write refused (stale): show what the store holds now, so another device's change is kept.
          version = undefined;
          await Promise.resolve(store.read()).then((list) => {
            loaded(list.filter(isPin));
          }, () => undefined);
        })
        .finally(() => {
          pending.value -= 1;
        });
    },
  };
}

/** Run the store's first read: `ok` gets the valid pins, `fail` the reason a read failed or threw. */
function loadPins(store: PinsStore, ok: (list: readonly Pin[]) => void, fail: (reason: unknown) => void): void {
  try {
    const read = store.read();
    if (isPromiseLike(read)) Promise.resolve(read).then((list) => {
      ok(list.filter(isPin));
    }, fail);
    else ok(read.filter(isPin));
  } catch (reason) {
    fail(reason);
  }
}

const withLabel = (location: string, label: string | undefined): Pin => {
  const trimmed = label?.trim() ?? "";
  return trimmed === "" ? { location } : { location, label: trimmed };
};

function moved(list: readonly Pin[], at: number, direction: "earlier" | "later"): readonly Pin[] | null {
  const to = direction === "earlier" ? at - 1 : at + 1;
  if (at === -1 || to < 0 || to >= list.length) return null;
  const next = [...list];
  next.splice(to, 0, ...next.splice(at, 1));
  return next;
}

/** `list` with the pin at `at` moved to the location `to`; a pin already there is dropped. Null: nothing to change. */
function relocated(list: readonly Pin[], at: number, to: string): readonly Pin[] | null {
  const pin = list[at];
  if (pin === undefined || pin.location === to) return null;
  return list.flatMap((other, index) => (index === at ? [{ ...pin, location: to }] : other.location === to ? [] : [other]));
}

/** The store's pins in memory: empty and not `ready` until its read ends, also when the read fails. */
function openPins(store: PinsStore) {
  const pins = shallowRef<readonly Pin[]>([]);
  const ready = ref(false);
  const error = shallowRef<unknown>(null);
  // After a failed first read the stored pins are unknown: a write would replace them with this empty list.
  const unread = ref(false);
  const writer = pinWriter(store, pins, error);
  let reading = false;
  const read = (): void => {
    if (reading) return;
    reading = true;
    loadPins(
      store,
      (list) => {
        reading = false;
        writer.loaded(list);
        unread.value = false;
        error.value = null;
        ready.value = true;
      },
      (reason) => {
        reading = false;
        error.value = reason;
        unread.value = true;
        ready.value = true;
      },
    );
  };
  read();
  return { pins, ready, error, unread, writer, read };
}

/**
 * The user's pins over a store. A change shows at once and is written in the background; writes land in order, and
 * a failed write puts back the last list the store accepted and sets `error`.
 */
export function usePins(store: PinsStore = browserPinsStore(), options: PinsOptions = {}): Pins {
  const { pins, ready, error, unread, writer, read } = openPins(store);

  const indexOf = (location: string): number => (ready.value ? pins.value.findIndex((pin) => pin.location === location) : -1);
  const canPinMore = computed(() => options.max === undefined || pins.value.length < options.max);
  const without = (at: number): readonly Pin[] => pins.value.filter((_, index) => index !== at);

  return {
    pins,
    ready,
    busy: writer.busy,
    error,
    canPinMore,
    max: options.max,
    isPinned: (location) => indexOf(location) !== -1,
    toggle(location, label) {
      if (!ready.value) return false;
      if (unread.value) {
        read();
        return false;
      }
      const at = indexOf(location);
      if (at === -1 && !canPinMore.value) return false;
      writer.set(at === -1 ? [...pins.value, withLabel(location, label)] : without(at));
      return true;
    },
    rename(location, label) {
      const at = indexOf(location);
      if (at !== -1) writer.set(pins.value.map((pin, index) => (index === at ? withLabel(location, label) : pin)));
    },
    move(location, direction) {
      const next = moved(pins.value, indexOf(location), direction);
      if (next !== null) writer.set(next);
    },
    remove(location) {
      const at = indexOf(location);
      if (at !== -1) writer.set(without(at));
    },
    relocate(from, to) {
      const next = relocated(pins.value, indexOf(from), to);
      if (next !== null) writer.set(next);
    },
  };
}
