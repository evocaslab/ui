import { ref, type Ref } from "vue";

import type { KeyValueStorage } from "../lists/storage";

export const DEFAULT_LOCALE_KEY = "ui.locale.v1";

export interface PickLocaleOptions {
  locales: readonly string[];
  stored: string | null | undefined;
  browserLanguages: readonly string[];
  fallback: string;
}

/**
 * The locale to use: the stored one if it is offered, else the best browser language (an exact match, then the same
 * primary language: `uk-UA` -> `uk`), else `fallback`. Matching ignores case and `_` vs `-`.
 */
export function pickLocale({ locales, stored, browserLanguages, fallback }: PickLocaleOptions): string {
  const norm = (code: string): string => code.toLowerCase().replace(/_/g, "-");
  const find = (code: string): string | undefined => locales.find((locale) => norm(locale) === norm(code));
  if (stored !== null && stored !== undefined) {
    const exact = find(stored);
    if (exact !== undefined) return exact;
  }
  for (const language of browserLanguages) {
    const exact = find(language);
    if (exact !== undefined) return exact;
    const primary = find(norm(language).split("-")[0] ?? "");
    if (primary !== undefined) return primary;
    const regional = locales.find((locale) => norm(locale).split("-")[0] === norm(language).split("-")[0]);
    if (regional !== undefined) return regional;
  }
  return fallback;
}

export interface UseLocaleOptions {
  locales: readonly string[];
  storageKey?: string;
  fallback: string;
  /** Defaults to `navigator.languages`. */
  browserLanguages?: readonly string[];
  /** Store the choice per account too (an app call; no HTTP here). */
  save?: (locale: string) => void | Promise<void>;
  /** The account's stored choice; applied once at start when it is offered. */
  load?: () => string | undefined | Promise<string | undefined>;
  storage?: KeyValueStorage;
  root?: HTMLElement;
}

export interface Locale {
  locale: Ref<string>;
  setLocale: (locale: string) => void;
}

function safeStorage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

function navigatorLanguages(): readonly string[] {
  try {
    return globalThis.navigator.languages;
  } catch {
    return [];
  }
}

/** The language of an app: remembered in `localStorage`, optionally per account; sets `<html lang>`. */
export function useLocale(options: UseLocaleOptions): Locale {
  const key = options.storageKey ?? DEFAULT_LOCALE_KEY;
  const storage = options.storage ?? safeStorage();
  const root = options.root ?? document.documentElement;
  let stored: string | null = null;
  try {
    stored = storage?.getItem(key) ?? null;
  } catch {
    stored = null;
  }
  const locale = ref(pickLocale({ locales: options.locales, stored, browserLanguages: options.browserLanguages ?? navigatorLanguages(), fallback: options.fallback }));
  root.setAttribute("lang", locale.value);

  function setLocale(next: string): void {
    const offered = options.locales.find((code) => code === next);
    if (offered === undefined) return;
    locale.value = offered;
    root.setAttribute("lang", offered);
    try {
      storage?.setItem(key, offered);
    } catch {
      // Not remembered; the page still works.
    }
    void Promise.resolve(options.save?.(offered)).catch(() => undefined);
  }

  if (options.load !== undefined) {
    void Promise.resolve(options.load())
      .then((remote) => {
        if (remote !== undefined && remote !== locale.value) setLocale(remote);
      })
      .catch(() => undefined);
  }
  return { locale, setLocale };
}

export interface LocaleOption {
  code: string;
  /** The language's own full name ("Українська"). */
  label: string;
  /** Short native name for the button ("Укр"); defaults to the first three letters of `label`. */
  short?: string;
  /**
   * Optional ISO 3166 region ("UA", "GB") whose flag may decorate the option. Shown only when the app sets the `flags`
   * prop of `UiLanguageSwitch` and the lib has a drawing for the region; a language is not a country, so the app picks
   * the region on purpose (docs/decisions/0001-language-picker.md).
   */
  flag?: string;
  /** Writing direction of the label; defaults to right-to-left for the RTL languages (ar, he, fa, ur, ...), else unset. */
  dir?: "ltr" | "rtl";
}

const RTL_LANGUAGES = new Set(["ar", "arc", "ckb", "dv", "fa", "he", "ks", "ps", "sd", "ug", "ur", "yi"]);

/** `rtl` for a right-to-left option (its `dir`, else by the code's primary language), otherwise `undefined`. */
export function localeDirection(option: LocaleOption): "ltr" | "rtl" | undefined {
  if (option.dir !== undefined) return option.dir;
  const primary = option.code.toLowerCase().split(/[-_]/)[0] ?? "";
  return RTL_LANGUAGES.has(primary) ? "rtl" : undefined;
}

/** The short native name shown on the language button. */
export function shortLocaleName(option: LocaleOption): string {
  return option.short ?? [...option.label].slice(0, 3).join("");
}
