import type { DialogText } from "./dialogs/dialogText";
import { LIST_TEXT_UK } from "./lists/listTextUk";
import type { LocaleText } from "./locale/localeText";
import { PAGE_TEXT_UK } from "./pages/pageTextUk";
import type { DiagramText, PartsText } from "./partsText";
import type { ActivityLogLabels } from "./activity/activityLabels";
import type { RunStepsLabels } from "./runSteps";
import { SHELL_TEXT_UK } from "./shell/shellTextUk";
import { APPEARANCE_TEXT } from "./theme/appearanceText";
import { THEME_PANEL_TEXT } from "./theme/themePanelText";
import type { ThemeText } from "./theme/themeText";
import type { UiText } from "./uiText";

const DIALOG: DialogText = {
  expand: "Розгорнути на весь екран",
  restore: "Відновити розмір",
  expandTip: "На весь екран",
  restoreTip: "Відновити розмір",
  close: "Закрити",
  unsavedBadge: "Незбережені зміни",
  unsavedTitle: "Відкинути незбережені зміни?",
  unsavedText: "Ваші зміни не збережено, їх буде втрачено.",
  unsavedKeep: "Продовжити редагування",
  unsavedDiscard: "Відкинути",
  confirmValueLabel: "Введіть показаний текст для підтвердження",
};
const LOCALE: LocaleText = { label: "Мова", filter: "Фільтр мов", noMatch: "Мову не знайдено" };
const THEME: ThemeText = { label: "Тема", light: "Світла", dark: "Темна", system: "Системна" };
const RUN_STEPS: RunStepsLabels = {
  region: "Кроки",
  waiting: "Очікує",
  running: "Виконується",
  done: "Готово",
  failed: "Помилка",
  skipped: "Пропущено",
  unknown: "Невідомо",
  duration: "Тривалість",
  time: "Час",
  input: "Вхідні дані",
  output: "Результат",
  cause: "Причина",
  branch: "Гілка",
  retry: "Повторити",
  retryStep: "Повторити: {n}",
  kept: "Уже виконано, повторно не запускатиметься: {n}.",
  nothingKept: "Жоден попередній крок не виконано, тож нічого не зберігається.",
  confirm: "Повторити зараз",
  cancel: "Скасувати",
};
const ACTIVITY: ActivityLogLabels = {
  region: "Активність",
  filterLegend: "Показати",
  filterAll: "Усі ({n})",
  filterErrors: "Помилки ({n})",
  filterWarnings: "Попередження ({n})",
  filterInfo: "Інформація ({n})",
  levelInfo: "Інформація",
  levelSuccess: "Успіх",
  levelWarning: "Попередження",
  levelError: "Помилка",
  details: "Подробиці",
  dismiss: "Закрити: {n}",
  dismissAll: "Закрити всі помилки",
  copy: "Копіювати журнал",
  copied: "Скопійовано",
  copyFailed: "Не вдалося скопіювати",
  clear: "Очистити",
  empty: "Ще нічого не відбулося.",
  noMatch: "Жоден запис не відповідає фільтру.",
};
const DIAGRAM: DiagramText = {
  bar: "Керування діаграмою",
  back: "Попередній крок",
  next: "Наступний крок",
  play: "Показати кроки",
  pause: "Пауза",
  zoomIn: "Збільшити",
  zoomOut: "Зменшити",
  reset: "Скинути масштаб",
  fit: "Вмістити в екран",
  hint: "Наведіть або виберіть блок, щоб простежити шлях. Esc скидає.",
  node: "{n}: {b} до нього, {a} після нього. Esc скидає.",
  step: "Крок {k} з {m}: {t}",
};
const PARTS: PartsText = {
  loading: "Завантаження",
  status: "Стан",
  detail: "Подробиці",
  chipsAll: "Усі",
  chipsTabs: "Фільтр",
  keysTitle: "Клавіатурні скорочення",
  keysClose: "Закрити",
  startSaved: "Збережено як вашу стартову сторінку.",
  startCleared: "Стартову сторінку скинуто.",
  startFailed: "Не вдалося зберегти стартову сторінку.",
  deckPrevious: "Попередній слайд",
  deckNext: "Наступний слайд",
  deckDots: "Слайди",
  deckAnnouncement: "Слайд {n} із {total}: {title}",
  deckDot: "Перейти до слайда {n}: {title}",
  deckSlide: "{n} із {total}: {title}",
  deckRole: "карусель",
  deckSlideRole: "слайд",
  deckKeys: [
    { keys: "Ліворуч, Праворуч, Page Up, Page Down, Пробіл", text: "Попередній або наступний слайд" },
    { keys: "Home, End", text: "Перший або останній слайд" },
    { keys: "від 1 до 9", text: "Перейти до цього слайда" },
    { keys: "[ та ]", text: "Попередня або наступна група" },
    { keys: "L", text: "Змінити мову" },
    { keys: "F", text: "На весь екран" },
    { keys: "?", text: "Цей список" },
    { keys: "Esc", text: "Закрити цей список" },
  ],
  runSteps: RUN_STEPS,
  activity: ACTIVITY,
  diagram: DIAGRAM,
};

/** Every text of the kit in Ukrainian: `provideUiText(UI_TEXT_UK, app)`. */
export const UI_TEXT_UK: Required<UiText> = {
  shell: SHELL_TEXT_UK,
  list: LIST_TEXT_UK,
  page: PAGE_TEXT_UK,
  dialog: DIALOG,
  locale: LOCALE,
  theme: THEME,
  themePanel: THEME_PANEL_TEXT.uk,
  appearance: APPEARANCE_TEXT.uk,
  parts: PARTS,
};
