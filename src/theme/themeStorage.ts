import {
  DEFAULT_THEME_PANEL_KEY,
  defaultValue,
  normalizeValue,
  panelPaintKey,
  readPanelValue,
  writePanelPaint,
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

/**
 * Coordinates a synchronous `localStorage` cache (for zero-FOUC `theme-init.js` first paint) with an optional async
 * store (such as `chrome.storage.local`) and cross-window sync (`storage` event + `asyncStorage.subscribe`).
 */
export function createThemeSyncStore(options: ThemeSyncStoreOptions = {}): ThemeSyncStore {
  const syncStorage = options.syncStorage ?? defaultSyncStorage();
  const asyncStorage = options.asyncStorage;

  function readSync(key: string = DEFAULT_THEME_PANEL_KEY, defaults: ThemePanelDefaults): ThemePanelValue | undefined {
    return readPanelValue(key, defaults, syncStorage);
  }

  function write(key: string, value: ThemePanelValue | undefined, defaults: ThemePanelDefaults): void {
    writePanelValue(key, value, syncStorage);
    if (value !== undefined) writePanelPaint(key, value, defaults, syncStorage);
    if (asyncStorage === undefined) return;
    if (value === undefined) {
      void Promise.resolve(asyncStorage.removeItem?.(key)).catch(() => undefined);
    } else {
      void Promise.resolve(asyncStorage.setItem(key, JSON.stringify(value))).catch(() => undefined);
    }
  }

  async function reconcile(
    key: string,
    defaults: ThemePanelDefaults,
    onUpdate?: (value: ThemePanelValue) => void,
  ): Promise<ThemePanelValue | undefined> {
    if (asyncStorage === undefined) return readSync(key, defaults);
    try {
      const raw = await asyncStorage.getItem(key);
      if (raw === null) return readSync(key, defaults);
      const next = normalizeValue(JSON.parse(raw), defaults);
      const current = readSync(key, defaults);
      if (JSON.stringify(current) !== JSON.stringify(next)) {
        writePanelValue(key, next, syncStorage);
        writePanelPaint(key, next, defaults, syncStorage);
        onUpdate?.(next);
      }
      return next;
    } catch {
      return readSync(key, defaults);
    }
  }

  function subscribe(key: string, defaults: ThemePanelDefaults, onUpdate: (value: ThemePanelValue) => void): () => void {
    const cleanups: (() => void)[] = [];

    const handleRaw = (raw: string | null): void => {
      if (raw === null) {
        writePanelValue(key, undefined, syncStorage);
        onUpdate(defaultValue(defaults));
        return;
      }
      try {
        const next = normalizeValue(JSON.parse(raw), defaults);
        writePanelValue(key, next, syncStorage);
        writePanelPaint(key, next, defaults, syncStorage);
        onUpdate(next);
      } catch {
        // Ignore malformed external payloads.
      }
    };

    if (typeof globalThis.addEventListener === "function") {
      const onStorage = (event: StorageEvent): void => {
        if (event.key !== key || event.key === panelPaintKey(key)) return;
        handleRaw(event.newValue);
      };
      globalThis.addEventListener("storage", onStorage);
      cleanups.push(() => globalThis.removeEventListener("storage", onStorage));
    }

    if (asyncStorage?.subscribe !== undefined) {
      const unsub = asyncStorage.subscribe((changedKey, newValue) => {
        if (changedKey === key) handleRaw(newValue);
      });
      cleanups.push(unsub);
    }

    return () => {
      for (const cleanup of cleanups) cleanup();
    };
  }

  return { readSync, write, reconcile, subscribe };
}
