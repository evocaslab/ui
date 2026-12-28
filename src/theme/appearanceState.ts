/**
 * Typography and accessibility preferences beside the theme: font, font size, reduced motion, the app's context menus
 * and a screen reader hint. One stored choice (`ui.appearance.v1`), shared with `<ui-appearance>` and `theme-init.js`;
 * mode and contrast stay with the theme panel's keys.
 */
import "./appearance.css";
import { APPEARANCE_KEY, paintAppearance, readStored } from "./appearanceCore";

export type UiFont = "default" | "system" | "sans" | "serif" | "mono";

/** The fonts a panel can offer; `default` is the app's own. */
export const UI_FONTS: readonly UiFont[] = ["default", "system", "sans", "serif", "mono"];

/** The root font scales a panel offers (1 is the browser's own size). */
export const UI_FONT_SIZES: readonly number[] = [0.875, 1, 1.125, 1.25, 1.5, 1.75, 2];

export interface AppearanceValue {
  font: UiFont;
  /** Multiplies the root font size, 0.8 to 2; `rem` sizes follow it. */
  fontSize: number;
  motion: "system" | "reduce";
  /** Off: a right click and a long press open the browser's own menu, not the app's. */
  customContextMenus: boolean;
  /** A hint for apps to offer simpler views; sets `data-sr-mode` on `<html>`. */
  screenReaderMode: boolean;
}

export const DEFAULT_APPEARANCE: Readonly<AppearanceValue> = paintAppearance(null, {});

function safeStorage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

/** The remembered choice; the defaults when nothing valid is stored. */
export function readAppearance(): AppearanceValue {
  return paintAppearance(null, readStored(safeStorage(), APPEARANCE_KEY, "")?.value);
}

/** Remembers only what differs from the defaults; with nothing to remember the key is removed. */
export function writeAppearance(value: AppearanceValue): void {
  const kept = Object.fromEntries(Object.entries(value).filter(([name, chosen]) => Reflect.get(DEFAULT_APPEARANCE, name) !== chosen));
  try {
    if (Object.keys(kept).length === 0) safeStorage()?.removeItem(APPEARANCE_KEY);
    else safeStorage()?.setItem(APPEARANCE_KEY, JSON.stringify(kept));
  } catch {
    // Not remembered; the page still works.
  }
}

/** Sets the attributes and variables of a choice on `root` (`<html>`). */
export function applyAppearance(value: AppearanceValue, root: HTMLElement = document.documentElement): void {
  paintAppearance(root, value);
}

/**
 * Paints the remembered choice now and after a change in another window, with no panel mounted; returns a function that
 * stops it. Call it once at app start, beside `watchStoredPanelValue`.
 */
export function watchStoredAppearance(root: HTMLElement = document.documentElement): () => void {
  const paint = (): void => applyAppearance(readAppearance(), root);
  const onStorage = (event: StorageEvent): void => {
    if (event.key === null || event.key === APPEARANCE_KEY) paint();
  };
  paint();
  globalThis.addEventListener("storage", onStorage);
  return () => globalThis.removeEventListener("storage", onStorage);
}

/**
 * A blocking script for `<head>` that paints the remembered choice before the first paint. A CSP needs its sha256 hash;
 * for `script-src 'self'` load `@evocaslab/ui/static/theme-init.js`, which paints the theme too.
 */
export function appearanceInitScript(): string {
  // The key is a constant of this library with no quote or "<" in it, so it is written as is.
  return `(function(){try{(${paintAppearance.toString()})(document.documentElement,JSON.parse(localStorage.getItem("${APPEARANCE_KEY}")))}catch(e){}})();`;
}

/** Whether the person turned the app's context menus off (painted on `<html>`). */
export function prefersNativeContextMenu(): boolean {
  return typeof document !== "undefined" && document.documentElement.getAttribute("data-context-menus") === "native";
}
