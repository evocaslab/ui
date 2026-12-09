import { inject, type InjectionKey } from "vue";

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
}

/** `app.provide(uiThemeConfigKey, { text: { dark: "Темна" } })` translates the theme switch. */
export const uiThemeConfigKey: InjectionKey<ThemeConfig> = Symbol("uiThemeConfig");

export function useThemeText(): ThemeText {
  return { ...DEFAULT_THEME_TEXT, ...inject(uiThemeConfigKey, {}).text };
}
