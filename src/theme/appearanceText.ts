import type { ThemePanelLocale } from "./themePanelText";
import type { UiFont } from "./appearanceState";

/** Every user-visible string `UiAppearancePanel` adds to the theme panel. */
export interface AppearanceText {
  title: string;
  font: string;
  fontNames: Record<UiFont, string>;
  fontSize: string;
  fontSizeHint: string;
  advanced: string;
  accessibility: string;
  reduceMotion: string;
  customContextMenus: string;
  screenReaderMode: string;
}

export const APPEARANCE_TEXT: Record<ThemePanelLocale, AppearanceText> = {
  en: {
    title: "Appearance",
    font: "Font",
    fontNames: { default: "App default", system: "System", sans: "Sans-serif", serif: "Serif", mono: "Monospace" },
    fontSize: "Font size",
    fontSizeHint: "On a small screen a large size leaves less room on each line.",
    advanced: "Advanced settings",
    accessibility: "Accessibility",
    reduceMotion: "Reduce motion",
    customContextMenus: "Use the app's right-click menus",
    screenReaderMode: "Simpler views for screen readers",
  },
  uk: {
    title: "Вигляд",
    font: "Шрифт",
    fontNames: { default: "Типовий для застосунку", system: "Системний", sans: "Без зарубок", serif: "Із зарубками", mono: "Моноширинний" },
    fontSize: "Розмір шрифту",
    fontSizeHint: "На малому екрані великий розмір залишає менше місця в рядку.",
    advanced: "Додаткові налаштування",
    accessibility: "Доступність",
    reduceMotion: "Менше анімації",
    customContextMenus: "Меню застосунку за правою кнопкою",
    screenReaderMode: "Простіші подання для зчитувачів екрана",
  },
  ru: {
    title: "Внешний вид",
    font: "Шрифт",
    fontNames: { default: "По умолчанию в приложении", system: "Системный", sans: "Без засечек", serif: "С засечками", mono: "Моноширинный" },
    fontSize: "Размер шрифта",
    fontSizeHint: "На маленьком экране крупный размер оставляет меньше места в строке.",
    advanced: "Дополнительные настройки",
    accessibility: "Доступность",
    reduceMotion: "Меньше анимации",
    customContextMenus: "Меню приложения по правой кнопке",
    screenReaderMode: "Упрощённые виды для программ чтения с экрана",
  },
};
