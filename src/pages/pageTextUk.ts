import type { PageText } from "./pageText";

/**
 * Ukrainian page header and template texts, opt-in: `app.provide(uiPageConfigKey, { text: PAGE_TEXT_UK })`. The save
 * states of `UiSettingsCard` (so of `UiChangePasswordForm`) come from here.
 */
export const PAGE_TEXT_UK: PageText = {
  breadcrumbs: "Навігаційний ланцюжок",
  help: "Довідка",
  helpDocs: "Читати документацію",
  loading: "Завантаження",
  empty: "Додайте свій перший елемент.",
  emptyNamed: "Почніть із додавання: {name}.",
  error: "Не вдалося завантажити сторінку.",
  retry: "Спробувати ще раз",
  forbidden: "У вас немає доступу до цієї сторінки.",
  forbiddenBody: "Зверніться до адміністратора, якщо ви маєте бачити її.",
  gone: "Сторінку не знайдено.",
  goneNamed: "Не знайдено: {name}.",
  goneBody: "Можливо, це видалено чи перенесено або посилання неправильне.",
  busy: "Виконується",
  sections: "На цій сторінці",
  previous: "Назад",
  next: "Далі",
  save: "Зберегти",
  saving: "Зберігаємо",
  saved: "Збережено",
  undo: "Відмінити",
  unsaved: "Незбережені зміни",
  discard: "Відкинути",
  cancel: "Скасувати",
};
