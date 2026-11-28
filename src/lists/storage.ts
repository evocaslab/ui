/** localStorage that never throws: a private window or blocked site data just means nothing is remembered. */
export function readJson(key: string, storage: Pick<Storage, "getItem"> | undefined = safeStorage()): unknown {
  try {
    const raw = storage?.getItem(key);
    return raw === null || raw === undefined ? undefined : (JSON.parse(raw) as unknown);
  } catch {
    return undefined;
  }
}

export function writeJson(key: string, value: unknown, storage: Pick<Storage, "setItem"> | undefined = safeStorage()): void {
  try {
    storage?.setItem(key, JSON.stringify(value));
  } catch {
    // Not remembered; the page still works.
  }
}

/** Forget `key`; a storage without `removeItem` keeps it. Never throws. */
export function removeJson(key: string, storage: Partial<Pick<Storage, "removeItem">> | undefined = safeStorage()): void {
  try {
    storage?.removeItem?.(key);
  } catch {
    // Still remembered; the page still works.
  }
}

function safeStorage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

export type KeyValueStorage = Pick<Storage, "getItem" | "setItem">;
