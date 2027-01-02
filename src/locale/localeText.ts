import { inject, type InjectionKey } from "vue";

/** Every user-visible string of the language switch. */
export interface LocaleText {
  label: string;
  /** Name of the filter field of a long list. */
  filter: string;
  /** Shown when the filter matches nothing. */
  noMatch: string;
}

export const DEFAULT_LOCALE_TEXT: LocaleText = { label: "Language", filter: "Filter languages", noMatch: "No language found" };

export interface LocaleConfig {
  text?: Partial<LocaleText>;
}

/** `app.provide(uiLocaleConfigKey, { text: { label: "Мова" } })` translates the language switch. */
export const uiLocaleConfigKey: InjectionKey<LocaleConfig> = Symbol("uiLocaleConfig");

/** Each text is read when used, so a reactive config changes the language of mounted components. */
export function useLocaleText(): LocaleText {
  const config = inject(uiLocaleConfigKey, {});
  return new Proxy(DEFAULT_LOCALE_TEXT, {
    get: (defaults, key: keyof LocaleText) => config.text?.[key] ?? defaults[key],
  });
}
