import { inject, type InjectionKey } from "vue";

import type { AppearanceText } from "./appearanceText";
import type { ThemePanelText } from "./themePanelText";

/** Every user-visible string of the theme switch. */
export interface ThemeText {
  label: string;
  light: string;
  dark: string;
  system: string;
}

export const DEFAULT_THEME_TEXT: ThemeText = { label: "Theme", light: "Light", dark: "Dark", system: "System" };

export interface ThemeConfig {
  text?: Partial<ThemeText>;
  /** Strings of `UiThemePanel` (the panel also has its own `locale` and `text` props). */
  panelText?: Partial<ThemePanelText>;
  /** Strings `UiAppearancePanel` adds to the theme panel. */
  appearanceText?: Partial<AppearanceText>;
}

/** `app.provide(uiThemeConfigKey, { text: { dark: "Темна" } })` translates the theme switch. */
export const uiThemeConfigKey: InjectionKey<ThemeConfig> = Symbol("uiThemeConfig");

/** Each text is read when used, so a reactive config changes the language of mounted components. */
export function useThemeText(): ThemeText {
  const config = inject(uiThemeConfigKey, {});
  return new Proxy(DEFAULT_THEME_TEXT, {
    get: (defaults, key: keyof ThemeText) => config.text?.[key] ?? defaults[key],
  });
}
