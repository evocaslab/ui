import { inject, type InjectionKey } from "vue";

/** Every user-visible string of the page header and templates. `{name}` is the page's entity name (the `name` prop). */
export interface PageText {
  breadcrumbs: string;
  help: string;
  helpDocs: string;
  loading: string;
  empty: string;
  emptyNamed: string;
  error: string;
  retry: string;
  forbidden: string;
  forbiddenBody: string;
  gone: string;
  goneNamed: string;
  goneBody: string;
  busy: string;
  sections: string;
  previous: string;
  next: string;
  save: string;
  saving: string;
  saved: string;
  undo: string;
  unsaved: string;
  discard: string;
  cancel: string;
}

export const DEFAULT_PAGE_TEXT: PageText = {
  breadcrumbs: "Breadcrumbs",
  help: "Help",
  helpDocs: "Read the documentation",
  loading: "Loading",
  empty: "Ready for your first item.",
  emptyNamed: "Start by adding {name}.",
  error: "This page could not be loaded.",
  retry: "Try again",
  forbidden: "You do not have access to this page.",
  forbiddenBody: "Ask an administrator if you think you should see it.",
  gone: "This page was not found.",
  goneNamed: "This {name} was not found.",
  goneBody: "It may have been deleted or moved, or the link is wrong.",
  busy: "Working",
  sections: "On this page",
  previous: "Previous",
  next: "Next",
  save: "Save",
  saving: "Saving",
  saved: "Saved",
  undo: "Undo",
  unsaved: "Unsaved changes",
  discard: "Discard",
  cancel: "Cancel",
};

export interface PageConfig {
  text?: Partial<PageText>;
}

/** `app.provide(uiPageConfigKey, { text: { retry: "Спробувати ще" } })` translates the page header and templates. */
export const uiPageConfigKey: InjectionKey<PageConfig> = Symbol("uiPageConfig");

/** Each string is read when used, so a reactive config or `text` changes the language of mounted pages. */
export function usePageText(): PageText {
  const config = inject(uiPageConfigKey, {});
  return new Proxy(DEFAULT_PAGE_TEXT, {
    get: (defaults, key: keyof PageText) => config.text?.[key] ?? defaults[key],
  });
}
