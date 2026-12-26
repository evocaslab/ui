/** Every user-visible string of the theme panel. `{name}` marks a value filled in at run time. */
export interface ThemePanelText {
  title: string;
  reset: string;
  /** The button of `exportable`: saves the theme as a JSON file. */
  exportTheme: string;
  mode: string;
  light: string;
  dark: string;
  system: string;
  contrast: string;
  contrastDefault: string;
  contrastStrong: string;
  contrastSystem: string;
  lightTheme: string;
  darkTheme: string;
  presets: string;
  accent: string;
  accentOwn: string;
  customAccent: string;
  customBackground: string;
  customForeground: string;
  /** The compact form's section of the three custom colours, and its state while none is set. */
  customColors: string;
  customNone: string;
  hexLabel: string;
  clear: string;
  invalidHex: string;
  /** What a custom accent, background or foreground must read with (for `refused`). */
  againstPage: string;
  againstText: string;
  againstBackground: string;
  /** `{color}`, `{ratio}`, `{min}`, `{against}`. */
  refused: string;
  /** `{color}`. */
  nearest: string;
  noNearest: string;
  /** `{color}`: the button that takes the nearest passing color. */
  use: string;
  preview: string;
  previewSample: string;
  previewButton: string;
  /** Preset names by id. */
  presetNames: Record<string, string>;
  /** Accent names by id. */
  accentNames: Record<string, string>;
}

export type ThemePanelLocale = "en" | "uk" | "ru";

const EN: ThemePanelText = {
  title: "Theme and colors",
  reset: "Reset to brand default",
  exportTheme: "Export theme",
  mode: "Mode",
  light: "Light",
  dark: "Dark",
  system: "System",
  contrast: "Contrast",
  contrastDefault: "Default",
  contrastStrong: "Strong",
  contrastSystem: "System",
  lightTheme: "Light theme",
  darkTheme: "Dark theme",
  presets: "Theme presets",
  accent: "Accent color",
  accentOwn: "Preset accent",
  customAccent: "Custom accent",
  customBackground: "Custom background",
  customForeground: "Custom foreground",
  customColors: "Custom colors",
  customNone: "None",
  hexLabel: "Hex code",
  clear: "Clear",
  invalidHex: "Enter six hex digits, like #3D5A80.",
  againstPage: "the page background",
  againstText: "the text and accent colors",
  againstBackground: "the background color",
  refused: "{color} is not used: its contrast with {against} is {ratio}:1 and at least {min}:1 is needed.",
  nearest: "Nearest passing color: {color}.",
  noNearest: "No passing color is near it; pick another.",
  use: "Use {color}",
  preview: "Preview",
  previewSample: "Sample text on the page",
  previewButton: "Button",
  presetNames: {
    light: "Brand light",
    lavender: "Lavender",
    cyber: "Cyber white",
    mint: "Mint",
    dark: "Brand dark",
    "purple-night": "Purple night",
    midnight: "Midnight blue",
    matrix: "Matrix green",
    crimson: "Crimson",
  },
  accentNames: { blue: "Blue", green: "Green", red: "Red", purple: "Purple", orange: "Orange", teal: "Teal", pink: "Pink" },
};

const UK: ThemePanelText = {
  title: "Тема і кольори",
  reset: "Скинути до типової теми бренду",
  exportTheme: "Експортувати тему",
  mode: "Режим",
  light: "Світла",
  dark: "Темна",
  system: "Як у системі",
  contrast: "Контраст",
  contrastDefault: "Звичайний",
  contrastStrong: "Посилений",
  contrastSystem: "Як у системі",
  lightTheme: "Світла тема",
  darkTheme: "Темна тема",
  presets: "Готові теми",
  accent: "Колір акценту",
  accentOwn: "Акцент теми",
  customAccent: "Свій акцент",
  customBackground: "Власне тло",
  customForeground: "Власний текст",
  customColors: "Власні кольори",
  customNone: "Немає",
  hexLabel: "Код кольору",
  clear: "Очистити",
  invalidHex: "Введіть шість шістнадцяткових цифр, наприклад #3D5A80.",
  againstPage: "тлом сторінки",
  againstText: "кольорами тексту й акценту",
  againstBackground: "кольором тла",
  refused: "Колір {color} не застосовано: його контраст із {against} становить {ratio}:1, а потрібно щонайменше {min}:1.",
  nearest: "Найближчий придатний колір: {color}.",
  noNearest: "Поруч немає придатного кольору; оберіть інший.",
  use: "Використати {color}",
  preview: "Попередній перегляд",
  previewSample: "Зразок тексту на сторінці",
  previewButton: "Кнопка",
  presetNames: {
    light: "Світла бренду",
    lavender: "Лавандова",
    cyber: "Кібер-біла",
    mint: "М'ятна",
    dark: "Темна бренду",
    "purple-night": "Фіолетова ніч",
    midnight: "Північний синій",
    matrix: "Матричний зелений",
    crimson: "Малиновий",
  },
  accentNames: { blue: "Синій", green: "Зелений", red: "Червоний", purple: "Фіолетовий", orange: "Помаранчевий", teal: "Бірюзовий", pink: "Рожевий" },
};

const RU: ThemePanelText = {
  title: "Тема и цвета",
  reset: "Сбросить до темы бренда по умолчанию",
  exportTheme: "Экспортировать тему",
  mode: "Режим",
  light: "Светлая",
  dark: "Тёмная",
  system: "Как в системе",
  contrast: "Контраст",
  contrastDefault: "Обычный",
  contrastStrong: "Усиленный",
  contrastSystem: "Как в системе",
  lightTheme: "Светлая тема",
  darkTheme: "Тёмная тема",
  presets: "Готовые темы",
  accent: "Цвет акцента",
  accentOwn: "Акцент темы",
  customAccent: "Свой акцент",
  customBackground: "Свой фон",
  customForeground: "Свой текст",
  customColors: "Свои цвета",
  customNone: "Нет",
  hexLabel: "Код цвета",
  clear: "Очистить",
  invalidHex: "Введите шесть шестнадцатеричных цифр, например #3D5A80.",
  againstPage: "фоном страницы",
  againstText: "цветами текста и акцента",
  againstBackground: "цветом фона",
  refused: "Цвет {color} не применён: его контраст с {against} равен {ratio}:1, а нужно не меньше {min}:1.",
  nearest: "Ближайший подходящий цвет: {color}.",
  noNearest: "Рядом нет подходящего цвета; выберите другой.",
  use: "Использовать {color}",
  preview: "Предпросмотр",
  previewSample: "Образец текста на странице",
  previewButton: "Кнопка",
  presetNames: {
    light: "Светлая бренда",
    lavender: "Лавандовая",
    cyber: "Кибер-белая",
    mint: "Мятная",
    dark: "Тёмная бренда",
    "purple-night": "Фиолетовая ночь",
    midnight: "Полуночный синий",
    matrix: "Матричный зелёный",
    crimson: "Малиновая",
  },
  accentNames: { blue: "Синий", green: "Зелёный", red: "Красный", purple: "Фиолетовый", orange: "Оранжевый", teal: "Бирюзовый", pink: "Розовый" },
};

export const THEME_PANEL_TEXT: Record<ThemePanelLocale, ThemePanelText> = { en: EN, uk: UK, ru: RU };

/** Fills `{name}` marks; a mark with no value stays as it is. */
export function fillText(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(/\{(\w+)\}/g, (mark: string, name: string) => values[name] ?? mark);
}
