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

/**
 * Icons are 24×24 SVG path strings by default (no icon font or Vuetify icon mapping required),
 * or any string Vuetify understands (e.g. an `mdi-*` class name) when overridden by the app.
 */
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

// Material Design Icon paths (Apache-2.0), inlined so dialogs show their icons without a font or mapping.
export const DEFAULT_ICONS: DialogIcons = {
  fullscreen: "M5,5H10V7H7V10H5V5M14,5H19V10H17V7H14V5M17,14H19V19H14V17H17V14M10,17V19H5V14H7V17H10Z",
  fullscreenExit: "M14,14H19V16H16V19H14V14M5,14H10V19H8V16H5V14M8,5H10V10H5V8H8V5M19,8V10H14V5H16V8H19Z",
  close: "M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z",
  discardWarning: "M12,2L1,21H23M12,6L19.53,19H4.47M11,10V14H13V10M11,16V18H13V16",
  discard: "M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19M8,9H16V19H8V9M15.5,4L14.5,3H9.5L8.5,4H5V6H19V4H15.5Z",
  edit: "M14.06,9L15,9.94L5.92,19H5V18.08L14.06,9M17.66,3C17.41,3 17.15,3.1 16.96,3.29L15.13,5.12L18.88,8.87L20.71,7.04C21.1,6.65 21.1,6 20.71,5.63L18.37,3.29C18.17,3.09 17.92,3 17.66,3M14.06,6.19L3,17.25V21H6.75L17.81,9.94L14.06,6.19Z",
  confirm: "M21,7L9,19L3.5,13.5L4.91,12.09L9,16.17L19.59,5.59L21,7Z",
  info: "M11,9H13V7H11M12,20C7.59,20 4,16.41 4,12C4,7.59 7.59,4 12,4C16.41,4 20,7.59 20,12C20,16.41 16.41,20 12,20M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M11,17H13V11H11V17Z",
  upload: "M14,2L20,8V20A2,2 0 0,1 18,22H6A2,2 0 0,1 4,20V4A2,2 0 0,1 6,2H14M18,20V9H13V4H6V20H18M12,12L16,16H13.5V19H10.5V16H8L12,12Z",
  shieldKey: "M12,1L3,5V11C3,16.55 6.84,21.74 12,23C17.16,21.74 21,16.55 21,11V5L12,1M12,3.18L19,6.3V11.22C19,12.92 18.5,14.65 17.65,16.17C16.6,18 15.14,19.5 13.42,20.43C12.96,20.68 12.48,20.89 12,21.05C11.52,20.89 11.04,20.68 10.58,20.43C8.86,19.5 7.4,18 6.35,16.17C5.5,14.65 5,12.92 5,11.22V6.3L12,3.18M12,7A2.5,2.5 0 0,0 9.5,9.5C9.5,10.54 10.13,11.43 11,11.82V17H13V15H15V13H13V11.82C13.87,11.43 14.5,10.54 14.5,9.5A2.5,2.5 0 0,0 12,7M12,8.5A1,1 0 0,1 13,9.5A1,1 0 0,1 12,10.5A1,1 0 0,1 11,9.5A1,1 0 0,1 12,8.5Z",
  bookmarks: "M15,5A2,2 0 0,1 17,7V23L10,20L3,23V7C3,5.89 3.9,5 5,5H15M9,1H19A2,2 0 0,1 21,3V19L19,18.13V3H7A2,2 0 0,1 9,1M15,7H5V20L10,17.82L15,20V7Z",
};

/** True when `icon` is a 24×24 SVG path data string rather than a font class or mapped icon name. */
export function isSvgPath(icon: string): boolean {
  return /^[Mm]\s*[\d.-]/u.test(icon);
}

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
