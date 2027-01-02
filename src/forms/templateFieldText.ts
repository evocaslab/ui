// Every word `UiTemplateField` shows, in English and Ukrainian. `{name}`, `{line}` and the like are filled in.
import type { MistakeKey } from "../template/types";

export interface TemplateFieldText {
  fields: string;
  search: string;
  noMatch: string;
  used: string;
  empty: string;
  preview: string;
  noPreview: string;
  stale: string;
  /** `{n}` is how many mistakes there are. */
  problems: string;
  /** Before each mistake: `{line}`, `{column}`, `{message}`. */
  at: string;
  /** `{name}` is what was written. */
  unknown: string;
  /** `{name}`, `{meant}`. */
  unknownMeant: string;
  /** What each kind of mistake says; `{name}` is the word of the template it is about. */
  mistakes: Record<MistakeKey, string>;
}

export const TEMPLATE_FIELD_TEXT: TemplateFieldText = {
  fields: "Placeholders: choose one to put it in the template",
  search: "Find a placeholder",
  noMatch: "No placeholder matches.",
  used: "used",
  empty: "no value now",
  preview: "Preview",
  noPreview: "No preview yet.",
  stale: "The template has a mistake: this is the last result without one.",
  problems: "Mistakes in the template: {n}",
  at: "Line {line}, column {column}: {message}",
  unknown: "Unknown placeholder “{name}”.",
  unknownMeant: "Unknown placeholder “{name}”. Did you mean “{meant}”?",
  mistakes: {
    unclosed: "“{name}” has no closing mark.",
    syntax: "This tag cannot be read near “{name}”.",
    unsupported: "“{name}” is not part of the template language.",
    noEnd: "This “{name}” has no end.",
    noStart: "“{name}” has nothing to end.",
    unknownFilter: "Unknown filter “{name}”.",
    argument: "The filter “{name}” is given a wrong value.",
    name: "The name “{name}” cannot be used here.",
    tooDeep: "The template is nested too deeply.",
    limit: "The result is too large.",
    type: "“{name}” cannot be used with this value.",
  },
};

export const TEMPLATE_FIELD_TEXT_UK: TemplateFieldText = {
  fields: "Підстановки: виберіть, щоб вставити в шаблон",
  search: "Знайти підстановку",
  noMatch: "Немає такої підстановки.",
  used: "використано",
  empty: "зараз без значення",
  preview: "Попередній перегляд",
  noPreview: "Ще нема що показати.",
  stale: "У шаблоні помилка: це останній результат без неї.",
  problems: "Помилок у шаблоні: {n}",
  at: "Рядок {line}, позиція {column}: {message}",
  unknown: "Невідома підстановка «{name}».",
  unknownMeant: "Невідома підстановка «{name}». Можливо, «{meant}»?",
  mistakes: {
    unclosed: "«{name}» не має закриття.",
    syntax: "Цей тег не читається біля «{name}».",
    unsupported: "«{name}» не входить до мови шаблонів.",
    noEnd: "Це «{name}» не має кінця.",
    noStart: "«{name}» нічого не закриває.",
    unknownFilter: "Невідомий фільтр «{name}».",
    argument: "Фільтр «{name}» отримав хибне значення.",
    name: "Назву «{name}» тут не можна використати.",
    tooDeep: "Забагато вкладень у шаблоні.",
    limit: "Результат завеликий.",
    type: "«{name}» не можна застосувати до цього значення.",
  },
};
