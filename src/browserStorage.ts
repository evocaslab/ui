/** `localStorage`, or a throwaway in-memory stand-in when the browser refuses access (private mode). */
export function browserStorage(): Pick<Storage, "getItem" | "setItem"> {
  try {
    return window.localStorage;
  } catch {
    const memory = new Map<string, string>();
    return {
      getItem: (key) => memory.get(key) ?? null,
      setItem: (key, value) => void memory.set(key, value),
    };
  }
}

export interface ChoiceOptions {
  /** Prepended to the key, so two apps on one origin do not share a choice (`"hq."`). Default none. */
  prefix?: string;
  storage?: Pick<Storage, "getItem" | "setItem">;
}

export interface ReadChoiceOptions<T extends string | number> extends ChoiceOptions {
  /** Returned when the stored value is missing, not in `allowed` or unreadable. */
  fallback: T;
}

/** A remembered choice that must be one of `allowed`; missing, unknown or unreadable gives `options.fallback`. */
export function readChoice<T extends string | number>(key: string, allowed: readonly T[], options: ReadChoiceOptions<T>): T {
  const { fallback } = options;
  try {
    const raw = (options.storage ?? browserStorage()).getItem((options.prefix ?? "") + key);
    return allowed.find((option) => String(option) === raw) ?? fallback;
  } catch {
    return fallback;
  }
}

/** Remember a choice; a refused write (private mode, full quota) only means it lasts until the page closes. */
export function writeChoice(key: string, value: string | number, options: ChoiceOptions = {}): void {
  try {
    (options.storage ?? browserStorage()).setItem((options.prefix ?? "") + key, String(value));
  } catch {
    // Not remembered; the page still works.
  }
}
