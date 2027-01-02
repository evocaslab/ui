import { inject, type InjectionKey } from "vue";

/** Every user-visible string of the dialog components; an app provides translations once with `uiDialogConfigKey`. */
export interface DialogText {
  expand: string;
  restore: string;
  expandTip: string;
  restoreTip: string;
  close: string;
  unsavedBadge: string;
  unsavedTitle: string;
  unsavedText: string;
  unsavedKeep: string;
  unsavedDiscard: string;
  /** Label of the typed-confirmation field of `UiConfirmDialog` (`confirmValue`). */
  confirmValueLabel: string;
}

/** Icons of the dialogs: a meaning (`"close"`), an SVG path or a name of the app's Vuetify icon set. */
export interface DialogIcons {
  fullscreen: string;
  fullscreenExit: string;
  close: string;
  discardWarning: string;
  discard: string;
  edit: string;
  confirm: string;
  info: string;
  upload: string;
  shieldKey: string;
  bookmarks: string;
}

export interface DialogConfig {
  text?: Partial<DialogText>;
  icons?: Partial<DialogIcons>;
  /** Prefix of the localStorage key that remembers each dialog's full-screen choice. */
  storagePrefix?: string;
}

export const DEFAULT_TEXT: DialogText = {
  expand: "Expand to full screen",
  restore: "Restore size",
  expandTip: "Full screen",
  restoreTip: "Restore size",
  close: "Close",
  unsavedBadge: "Unsaved changes",
  unsavedTitle: "Discard unsaved changes?",
  unsavedText: "Your changes have not been saved and will be lost.",
  unsavedKeep: "Keep editing",
  unsavedDiscard: "Discard",
  confirmValueLabel: "Type the text shown to confirm",
};

export const DEFAULT_ICONS: DialogIcons = {
  fullscreen: "fullscreen",
  fullscreenExit: "fullscreenExit",
  close: "close",
  discardWarning: "warning",
  discard: "delete",
  edit: "edit",
  confirm: "confirm",
  info: "info",
  upload: "upload",
  shieldKey: "security",
  bookmarks: "bookmark",
};

export const DEFAULT_STORAGE_PREFIX = "ui.dialog.fullscreen.";

/** `app.provide(uiDialogConfigKey, { text: { close: "Закрити" } })` translates or re-icons every dialog. */
export const uiDialogConfigKey: InjectionKey<DialogConfig> = Symbol("uiDialogConfig");

/** The provided config over the English defaults. */
export function useDialogConfig(): { text: DialogText; icons: DialogIcons; storagePrefix: string } {
  const config = inject(uiDialogConfigKey, {});
  return {
    // Read when used, so a reactive config changes the language of an open dialog.
    text: new Proxy(DEFAULT_TEXT, { get: (defaults, key: keyof DialogText) => config.text?.[key] ?? defaults[key] }),
    icons: { ...DEFAULT_ICONS, ...config.icons },
    storagePrefix: config.storagePrefix ?? DEFAULT_STORAGE_PREFIX,
  };
}
