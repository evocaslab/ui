import { type App, computed, inject, type InjectionKey, type MaybeRefOrGetter, provide, toValue } from "vue";

import { type DialogText, uiDialogConfigKey } from "./dialogs/dialogText";
import { type ListText, uiListConfigKey } from "./lists/listText";
import { type LocaleText, uiLocaleConfigKey } from "./locale/localeText";
import { type PageText, uiPageConfigKey } from "./pages/pageText";
import { type PartsText, uiPartsConfigKey } from "./partsText";
import { type ShellText, uiShellConfigKey } from "./shell/shellText";
import type { AppearanceText } from "./theme/appearanceText";
import type { ThemePanelText } from "./theme/themePanelText";
import { type ThemeText, uiThemeConfigKey } from "./theme/themeText";

/** Every text of the kit, by group; whatever is left out stays English. */
export interface UiText {
  shell?: Partial<ShellText>;
  list?: Partial<ListText>;
  page?: Partial<PageText>;
  dialog?: Partial<DialogText>;
  locale?: Partial<LocaleText>;
  theme?: Partial<ThemeText>;
  themePanel?: Partial<ThemePanelText>;
  appearance?: Partial<AppearanceText>;
  parts?: Partial<PartsText>;
}

/** Which field of a group's config each group of `UiText` fills. */
const DOORS: readonly { key: InjectionKey<object>; fields: Readonly<Record<string, keyof UiText>> }[] = [
  { key: uiShellConfigKey, fields: { text: "shell" } },
  { key: uiListConfigKey, fields: { text: "list" } },
  { key: uiPageConfigKey, fields: { text: "page" } },
  { key: uiDialogConfigKey, fields: { text: "dialog" } },
  { key: uiLocaleConfigKey, fields: { text: "locale" } },
  { key: uiThemeConfigKey, fields: { text: "theme", panelText: "themePanel", appearanceText: "appearance" } },
  { key: uiPartsConfigKey, fields: { text: "parts" } },
];

/** `outer` with the given texts over its own; everything else of it (icons, storage prefix) passes through. */
function withText(outer: object, fields: Readonly<Record<string, keyof UiText>>, text: MaybeRefOrGetter<UiText>): object {
  // Merged once per change: a component reads its texts one by one.
  const merged = new Map(
    Object.entries(fields).map(([field, group]) => [
      field,
      computed<object>(() => ({ ...(Reflect.get(outer, field) as object | undefined), ...toValue(text)[group] })), // reason: a config's text fields are plain objects
    ]),
  );
  return new Proxy(outer, {
    get: (target, field) => (typeof field === "string" ? merged.get(field)?.value : undefined) ?? Reflect.get(target, field),
  });
}

/**
 * All texts of the kit through one door: `provideUiText(UI_TEXT_UK, app)` once at the app's root, or without `app` in a
 * component's setup for what is below it. Give a ref or a getter and every mounted component changes its language with
 * it. Texts provided earlier through a single group's key (`uiListConfigKey`, ...) stay, under these.
 */
export function provideUiText(text: MaybeRefOrGetter<UiText>, app?: App): void {
  for (const { key, fields } of DOORS) {
    if (app === undefined) provide(key, withText(inject(key, {}), fields, text));
    else app.provide(key, withText(app.runWithContext(() => inject(key, {})), fields, text));
  }
}
