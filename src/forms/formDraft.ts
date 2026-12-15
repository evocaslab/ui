import { watch, type Ref } from "vue";

/** What a draft needs from a store: `sessionStorage` has all of it. */
export type DraftStorage = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;

const DRAFT_PREFIX = "ui.draft.v1.";

/** `sessionStorage`, or a throwaway in-memory stand-in when the browser refuses access (private mode, no window). */
function sessionDraftStorage(): DraftStorage {
  try {
    return window.sessionStorage;
  } catch {
    const memory = new Map<string, string>();
    return {
      getItem: (key) => memory.get(key) ?? null,
      setItem: (key, value) => void memory.set(key, value),
      removeItem: (key) => void memory.delete(key),
      key: (index) => [...memory.keys()][index] ?? null,
      get length() {
        return memory.size;
      },
    };
  }
}

let fallback: DraftStorage | undefined;
function defaultStorage(): DraftStorage {
  fallback ??= sessionDraftStorage();
  return fallback;
}

export interface FormDraftOptions<T> {
  /** Is a stored value usable? A value that fails (bad JSON or the wrong shape) is ignored and removed. */
  validate: (value: unknown) => value is T;
  /** Default `sessionStorage` (memory when the browser refuses it): a draft ends with the tab. */
  storage?: DraftStorage;
  /** `true` while the form is open: the draft is cleared when it turns false (Cancel, Esc, a finished save). */
  open?: Ref<boolean>;
}

export interface FormDraft<T> {
  /** The saved draft, or `undefined` when there is none or it is unreadable (never throws). */
  restore: () => T | undefined;
  /** Keep `value` as the draft; a refused write (full quota) only means it is not kept. */
  save: (value: T) => void;
  /** Drop the draft. */
  clear: () => void;
}

/**
 * Keeps one form's draft in `sessionStorage` under `key` (stored as `ui.draft.v1.<key>`), so a reload or an accidental
 * navigation does not lose typed work. Read it with `restore()` when the form opens, call `save(values)` as it changes.
 * Whatever is stored is parsed as untrusted: bad JSON or a value `validate` refuses gives `undefined` and the entry is
 * removed. Do not keep secrets in a draft (passwords, codes): it is plain text in the browser. With `open` the draft is
 * cleared when the form closes; on sign-out call `clearFormDrafts()`.
 */
export function useFormDraft<T>(key: string, options: FormDraftOptions<T>): FormDraft<T> {
  const store = (): DraftStorage => options.storage ?? defaultStorage();
  const name = DRAFT_PREFIX + key;
  const clear = (): void => {
    try {
      store().removeItem(name);
    } catch {
      // Storage refused: nothing was kept either.
    }
  };
  if (options.open !== undefined) {
    watch(options.open, (isOpen) => {
      if (!isOpen) clear();
    });
  }
  return {
    restore() {
      let raw: string | null;
      try {
        raw = store().getItem(name);
      } catch {
        return undefined;
      }
      if (raw === null) return undefined;
      try {
        const parsed: unknown = JSON.parse(raw);
        if (options.validate(parsed)) return parsed;
      } catch {
        // Not JSON: removed below like a value of the wrong shape.
      }
      clear();
      return undefined;
    },
    save(value) {
      try {
        store().setItem(name, JSON.stringify(value));
      } catch {
        // Not kept; the form still works.
      }
    },
    clear,
  };
}

/** Drop every form draft of this tab (call it on sign-out, so the next person never sees the last one's work). */
export function clearFormDrafts(storage: DraftStorage = defaultStorage()): void {
  try {
    const names: string[] = [];
    for (let index = 0; index < storage.length; index += 1) {
      const name = storage.key(index);
      if (name?.startsWith(DRAFT_PREFIX) === true) names.push(name);
    }
    for (const name of names) storage.removeItem(name);
  } catch {
    // Storage refused: there is nothing to clear.
  }
}
