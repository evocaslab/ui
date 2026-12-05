import { computed, onScopeDispose, ref, type ComputedRef, type Ref } from "vue";

import type { KeyValueStorage } from "../lists/storage";

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_PREFERENCES: readonly ThemePreference[] = ["light", "dark", "system"];
/** Versioned: a change of the stored shape gets a new key. */
export const DEFAULT_THEME_KEY = "ui.theme.v1";

export function isThemePreference(value: unknown): value is ThemePreference {
  return THEME_PREFERENCES.some((preference) => preference === value);
}

/** `system` follows the OS; the other two are themselves. */
export function resolveTheme(preference: ThemePreference, prefersDark: boolean): ResolvedTheme {
  if (preference === "system") return prefersDark ? "dark" : "light";
  return preference;
}

function safeStorage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

/** The remembered preference, or `undefined` when nothing valid is stored (or storage is blocked). */
export function readThemePreference(key: string = DEFAULT_THEME_KEY, storage: Pick<Storage, "getItem"> | undefined = safeStorage()): ThemePreference | undefined {
  try {
    const raw = storage?.getItem(key);
    return isThemePreference(raw) ? raw : undefined;
  } catch {
    return undefined;
  }
}

export function writeThemePreference(preference: ThemePreference, key: string = DEFAULT_THEME_KEY, storage: Pick<Storage, "setItem"> | undefined = safeStorage()): void {
  try {
    storage?.setItem(key, preference);
  } catch {
    // Not remembered; the page still works.
  }
}

/** Whether the OS asks for a dark theme; `false` without `matchMedia`. */
export function systemPrefersDark(): boolean {
  try {
    return globalThis.matchMedia("(prefers-color-scheme: dark)").matches;
  } catch {
    return false;
  }
}

/** Sets `data-theme` (light|dark) and `color-scheme` on `root`; returns what was applied. */
export function applyTheme(preference: ThemePreference, root: HTMLElement = document.documentElement, prefersDark: boolean = systemPrefersDark()): ResolvedTheme {
  const resolved = resolveTheme(preference, prefersDark);
  root.setAttribute("data-theme", resolved);
  root.style.colorScheme = resolved;
  return resolved;
}

/**
 * A tiny self-contained script for the `<head>` of `index.html` (`<script>` + this string), so the theme is set before
 * the first paint and nothing flashes. It never throws; the key is escaped into the script.
 *
 * It is an inline script, so a `script-src 'self'` policy blocks it. Allow it with a hash: the browser's console error
 * prints the `sha256-…` value, or compute it with `openssl dgst -sha256 -binary | base64` over the exact script text
 * (the key is part of that text, so a different key is a different hash); then send
 * `script-src 'self' 'sha256-<hash>'`. Without it the page still works, but the theme is set after the first paint.
 */
export function themeInitScript(key: string = DEFAULT_THEME_KEY): string {
  const quoted = JSON.stringify(key).replace(/</g, "\\u003c");
  return (
    `(function(){try{var p=null;try{p=localStorage.getItem(${quoted})}catch(e){}` +
    `var d=false;try{d=matchMedia("(prefers-color-scheme: dark)").matches}catch(e){}` +
    `var t=p==="light"||p==="dark"?p:d?"dark":"light";` +
    `var r=document.documentElement;r.setAttribute("data-theme",t);r.style.colorScheme=t}catch(e){}})();`
  );
}

export interface UseThemeOptions {
  storageKey?: string;
  /** Preference when nothing is remembered. */
  fallback?: ThemePreference;
  /** Store the choice per account too (an app call; no HTTP here). */
  save?: (preference: ThemePreference) => void | Promise<void>;
  /** The account's stored choice; applied once at start when it is a valid preference. */
  load?: () => ThemePreference | undefined | Promise<ThemePreference | undefined>;
  storage?: KeyValueStorage;
  root?: HTMLElement;
}

export interface Theme {
  preference: Ref<ThemePreference>;
  resolved: ComputedRef<ResolvedTheme>;
  setPreference: (preference: ThemePreference) => void;
  /** light -> dark -> system -> light. */
  cycle: () => void;
}

/** The theme state of an app: remembered in `localStorage`, optionally per account, following the OS while `system`. */
export function useTheme(options: UseThemeOptions = {}): Theme {
  const key = options.storageKey ?? DEFAULT_THEME_KEY;
  const preference = ref<ThemePreference>(readThemePreference(key, options.storage) ?? options.fallback ?? "system");
  const prefersDark = ref(systemPrefersDark());
  const resolved = computed(() => resolveTheme(preference.value, prefersDark.value));

  function apply(): void {
    applyTheme(preference.value, options.root, prefersDark.value);
  }

  function setPreference(next: ThemePreference): void {
    preference.value = next;
    writeThemePreference(next, key, options.storage);
    apply();
    void Promise.resolve(options.save?.(next)).catch(() => undefined);
  }

  function cycle(): void {
    setPreference(THEME_PREFERENCES[(THEME_PREFERENCES.indexOf(preference.value) + 1) % THEME_PREFERENCES.length] ?? "system");
  }

  apply();

  try {
    const query = globalThis.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (event: MediaQueryListEvent): void => {
      prefersDark.value = event.matches;
      apply();
    };
    query.addEventListener("change", onChange);
    onScopeDispose(() => query.removeEventListener("change", onChange), true);
  } catch {
    // No matchMedia: `system` stays light.
  }

  if (options.load !== undefined) {
    void Promise.resolve(options.load())
      .then((remote) => {
        if (remote !== undefined && isThemePreference(remote) && remote !== preference.value) {
          preference.value = remote;
          writeThemePreference(remote, key, options.storage);
          apply();
        }
      })
      .catch(() => undefined);
  }

  return { preference, resolved, setPreference, cycle };
}
