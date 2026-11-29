import { ref, watch, type Ref } from "vue";

import { browserStorage } from "./browserStorage";

type PersistStorage = Pick<Storage, "getItem" | "setItem"> & Partial<Pick<Storage, "removeItem">>;

export interface PersistedRefOptions<T> {
  /** Prepended to the key, so two apps on one origin do not share a value (`"app."`). Default none. */
  prefix?: string;
  /**
   * Is a stored value usable? A value that fails is dropped (removed from storage) and `fallback` is used. Default: the
   * stored value has the same JSON shape as `fallback` (same `typeof`, array or not, null or not).
   */
  validate?: (value: unknown) => value is T;
  /** Default `browserStorage()`: `localStorage`, or memory when the browser refuses it. */
  storage?: PersistStorage;
}

function sameShape<T>(fallback: T): (value: unknown) => value is T {
  return (value: unknown): value is T =>
    typeof value === typeof fallback && Array.isArray(value) === Array.isArray(fallback) && (value === null) === (fallback === null);
}

function read<T>(storage: PersistStorage, key: string, { fallback, valid }: { fallback: T; valid: (value: unknown) => value is T }): T {
  let raw: string | null;
  try {
    raw = storage.getItem(key);
  } catch {
    return fallback;
  }
  if (raw === null) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (valid(parsed)) return parsed;
  } catch {
    // Not JSON: dropped below like an invalid value.
  }
  try {
    storage.removeItem?.(key);
  } catch {
    // Left in place; it is ignored again on the next read.
  }
  return fallback;
}

/**
 * A ref that remembers its value between visits: stored as JSON under `prefix + key`, written on every change (deep).
 * A missing, unreadable or invalid stored value gives `fallback`; blocked or full storage only means the value lasts
 * until the page closes.
 */
export function usePersistedRef<T>(key: string, fallback: T, options: PersistedRefOptions<T> = {}): Ref<T> {
  const storage = options.storage ?? browserStorage();
  const fullKey = (options.prefix ?? "") + key;
  const state = ref(read(storage, fullKey, { fallback, valid: options.validate ?? sameShape(fallback) })) as Ref<T>;
  watch(
    state,
    (value) => {
      try {
        storage.setItem(fullKey, JSON.stringify(value));
      } catch {
        // Not remembered; the ref still holds the value.
      }
    },
    { deep: true, flush: "sync" },
  );
  return state;
}
