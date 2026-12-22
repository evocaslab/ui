import {
  DEFAULT_THEME_PANEL_KEY,
  defaultValue,
  normalizeValue,
  panelPaintCache,
  panelPaintKey,
  readPanelValue,
  writePanelValue,
} from "./themePanelState";
import type { ExtensionStorageArea, ThemePanelDefaults, ThemePanelValue } from "./themePanelState";

/** Pluggable async storage (e.g. `chrome.storage.local` in MV3 extensions or a server preference API). */
export interface AsyncThemeStorage {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem?: (key: string) => Promise<void>;
  /** Subscribe to external / cross-window changes; returns an unsubscribe function. */
  subscribe?: (listener: (key: string, newValue: string | null) => void) => () => void;
}

/** An extension's storage area (`chrome.storage.local`) as an `AsyncThemeStorage`; it keeps the value as an object. */
export function extensionThemeStorage(area: ExtensionStorageArea): AsyncThemeStorage {
  const getItem = async (key: string): Promise<string | null> => {
    const raw = (await area.get(key))[key];
    return raw === undefined || raw === null ? null : JSON.stringify(raw);
  };
  return {
    getItem,
    setItem: async (key, value) => {
      const parsed: unknown = JSON.parse(value);
      await area.set({ [key]: parsed });
    },
    removeItem: async (key) => {
      await area.remove(key);
    },
    subscribe: (listener) => {
      const onChanged = (changes: Record<string, { newValue?: unknown }>): void => {
        for (const key of Object.keys(changes)) {
          void getItem(key)
            .then((value) => listener(key, value))
            .catch(() => undefined);
        }
      };
      area.onChanged?.addListener(onChanged);
      return () => area.onChanged?.removeListener(onChanged);
    },
  };
}

export interface ThemeSyncStoreOptions {
  /** Synchronous cache for first-paint reads (`localStorage` by default). */
  syncStorage?: Pick<Storage, "getItem" | "setItem" | "removeItem">;
  /** Optional async backing store (e.g. `chrome.storage.local`). */
  asyncStorage?: AsyncThemeStorage;
}

export interface ThemeSyncStore {
  readSync: (key: string, defaults: ThemePanelDefaults) => ThemePanelValue | undefined;
  write: (key: string, value: ThemePanelValue | undefined, defaults: ThemePanelDefaults) => void;
  reconcile: (key: string, defaults: ThemePanelDefaults, onUpdate?: (value: ThemePanelValue) => void) => Promise<ThemePanelValue | undefined>;
  subscribe: (key: string, defaults: ThemePanelDefaults, onUpdate: (value: ThemePanelValue) => void) => () => void;
}

function defaultSyncStorage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

interface Stores {
  sync: ThemeSyncStoreOptions["syncStorage"];
  remote: AsyncThemeStorage | undefined;
}

function cache(stores: Stores, key: string, painted: { value: ThemePanelValue; defaults: ThemePanelDefaults }): void {
  const { value, defaults } = painted;
  writePanelValue(key, value, stores.sync);
  try {
    stores.sync?.setItem(panelPaintKey(key), panelPaintCache(value, defaults));
  } catch {
    // Not remembered; the page paints after start instead.
  }
}

async function reconcileStores(
  stores: Stores,
  target: { key: string; defaults: ThemePanelDefaults },
  onUpdate?: (value: ThemePanelValue) => void,
): Promise<ThemePanelValue | undefined> {
  const { key, defaults } = target;
  const readSync = (): ThemePanelValue | undefined => readPanelValue(key, defaults, stores.sync);
  if (stores.remote === undefined) return readSync();
  try {
    const raw = await stores.remote.getItem(key);
    if (raw === null) return readSync();
    const next = normalizeValue(JSON.parse(raw), defaults);
    if (JSON.stringify(readSync()) !== JSON.stringify(next)) {
      cache(stores, key, { value: next, defaults });
      onUpdate?.(next);
    }
    return next;
  } catch {
    return readSync();
  }
}

function subscribeStores(
  stores: Stores,
  target: { key: string; defaults: ThemePanelDefaults },
  onUpdate: (value: ThemePanelValue) => void,
): () => void {
  const { key, defaults } = target;
  const cleanups: (() => void)[] = [];

  const handleRaw = (raw: string | null): void => {
    if (raw === null) {
      writePanelValue(key, undefined, stores.sync);
      onUpdate(defaultValue(defaults));
      return;
    }
    try {
      const next = normalizeValue(JSON.parse(raw), defaults);
      cache(stores, key, { value: next, defaults });
      onUpdate(next);
    } catch {
      // Ignore malformed external payloads.
    }
  };

  if (typeof globalThis.addEventListener === "function") {
    const onStorage = (event: StorageEvent): void => {
      if (event.key === key) handleRaw(event.newValue);
    };
    globalThis.addEventListener("storage", onStorage);
    cleanups.push(() => globalThis.removeEventListener("storage", onStorage));
  }

  if (stores.remote?.subscribe !== undefined) {
    cleanups.push(
      stores.remote.subscribe((changedKey, newValue) => {
        if (changedKey === key) handleRaw(newValue);
      }),
    );
  }

  return () => {
    for (const cleanup of cleanups) cleanup();
  };
}

/**
 * Coordinates a synchronous `localStorage` cache (for zero-FOUC `theme-init.js` first paint) with an optional async
 * store (such as `chrome.storage.local`) and cross-window sync (`storage` event + `asyncStorage.subscribe`).
 */
export function createThemeSyncStore(options: ThemeSyncStoreOptions = {}): ThemeSyncStore {
  const stores: Stores = { sync: options.syncStorage ?? defaultSyncStorage(), remote: options.asyncStorage };

  function readSync(key: string = DEFAULT_THEME_PANEL_KEY, defaults: ThemePanelDefaults): ThemePanelValue | undefined {
    return readPanelValue(key, defaults, stores.sync);
  }

  function write(key: string, value: ThemePanelValue | undefined, defaults: ThemePanelDefaults): void {
    if (value === undefined) writePanelValue(key, undefined, stores.sync);
    else cache(stores, key, { value, defaults });
    const { remote } = stores;
    if (remote === undefined) return;
    const done = value === undefined ? remote.removeItem?.(key) : remote.setItem(key, JSON.stringify(value));
    void Promise.resolve(done).catch(() => undefined);
  }

  return {
    readSync,
    write,
    reconcile: (key, defaults, onUpdate) => reconcileStores(stores, { key, defaults }, onUpdate),
    subscribe: (key, defaults, onUpdate) => subscribeStores(stores, { key, defaults }, onUpdate),
  };
}
