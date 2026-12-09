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

/** Icons are strings Vuetify understands (mdi class names by default, or SVG paths from `@mdi/js`). */
export interface DialogIcons {
  fullscreen: string;
  fullscreenExit: string;
  close: string;
  discardWarning: string;
  discard: string;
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
  fullscreen: "mdi-fullscreen",
  fullscreenExit: "mdi-fullscreen-exit",
  close: "mdi-close",
  discardWarning: "mdi-alert-outline",
  discard: "mdi-delete-outline",
};

export const DEFAULT_STORAGE_PREFIX = "ui.dialog.fullscreen.";

/** `app.provide(uiDialogConfigKey, { text: { close: "Закрити" } })` translates or re-icons every dialog. */
export const uiDialogConfigKey: InjectionKey<DialogConfig> = Symbol("uiDialogConfig");

/** The provided config over the English defaults. */
export function useDialogConfig(): { text: DialogText; icons: DialogIcons; storagePrefix: string } {
  const config = inject(uiDialogConfigKey, {});
  return {
    text: { ...DEFAULT_TEXT, ...config.text },
    icons: { ...DEFAULT_ICONS, ...config.icons },
    storagePrefix: config.storagePrefix ?? DEFAULT_STORAGE_PREFIX,
  };
}
