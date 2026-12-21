import { normalizeHex } from "../forms/colorField";
import { checkContrast, mixColors, readableOn } from "./themeColors";
import type { ContrastCheck } from "./themeColors";
import { isThemePreference, resolveTheme, systemPrefersDark } from "./theme";
import type { ResolvedTheme, ThemePreference } from "./theme";
import { DEFAULT_PRESET, THEME_ACCENTS, THEME_PANEL_VARS, THEME_PRESETS } from "./themePresets";
import type { ThemePreset } from "./themePresets";

/** The choice of the panel; `""` for `accent` and `background` means "the preset's own". */
export interface ThemePanelValue {
  mode: ThemePreference;
  preset: string;
  /** `#RRGGBB` or `""`. */
  accent: string;
  /** `#RRGGBB` or `""`. */
  background: string;
}

/** What an app feeds from its brand config. */
export interface ThemePanelDefaults {
  preset: string;
  /** `#RRGGBB` brand accent; empty or missing keeps the preset's own. */
  accent?: string;
  /**
   * The app's brand colour, one `#RRGGBB` per mode: it replaces the accent of the presets `light` and `dark` (buttons
   * and links), the other presets keep their own. It is the preset's own colour, so the person's choice of an accent
   * still lies over it and Reset returns to it.
   */
  brandAccent?: { light: string; dark: string };
  /** Preset ids the app allows; empty or missing allows every preset. */
  allowedPresets?: readonly string[];
  /** Mode of the brand default; missing takes the mode of the default preset. */
  mode?: ThemePreference;
}

/** The colours the page gets: a preset with the custom accent and background laid over it. */
export interface ThemeColors {
  paper: string;
  surface: string;
  ink: string;
  muted: string;
  border: string;
  accent: string;
  onAccent: string;
}

export const DEFAULT_THEME_PANEL_KEY = "ui.theme-panel.v1";

/** The `light` or `dark` preset in the app's brand colour; any other preset, or a malformed colour, stays as it is. */
function branded(preset: ThemePreset, brand: ThemePanelDefaults["brandAccent"]): ThemePreset {
  if (preset.id !== preset.mode) return preset;
  const accent = normalizeHex(brand?.[preset.mode] ?? "");
  return accent === null ? preset : { ...preset, accent, onAccent: readableOn(accent) };
}

export function allowedPresets(defaults: ThemePanelDefaults): readonly ThemePreset[] {
  const ids = defaults.allowedPresets ?? [];
  const list = THEME_PRESETS.filter((preset) => ids.includes(preset.id));
  return (list.length > 0 ? list : THEME_PRESETS).map((preset) => branded(preset, defaults.brandAccent));
}

/** The preset that opens a mode: the brand default when it fits, else the first allowed one of that mode. */
export function presetForMode(defaults: ThemePanelDefaults, resolved: ResolvedTheme): ThemePreset {
  const list = allowedPresets(defaults);
  const brand = list.find((preset) => preset.id === defaults.preset);
  const fit = brand?.mode === resolved ? brand : list.find((preset) => preset.mode === resolved);
  return fit ?? brand ?? list[0] ?? DEFAULT_PRESET;
}

/** The brand default: what Reset returns to. */
export function defaultValue(defaults: ThemePanelDefaults): ThemePanelValue {
  const brand = allowedPresets(defaults).find((preset) => preset.id === defaults.preset) ?? presetForMode(defaults, "light");
  return { mode: defaults.mode ?? brand.mode, preset: brand.id, accent: normalizeHex(defaults.accent ?? "") ?? "", background: "" };
}

/** The preset in force: the chosen one when it is allowed and fits the resolved mode, else the mode's opening preset. */
export function activePreset(value: ThemePanelValue, defaults: ThemePanelDefaults, prefersDark: boolean): ThemePreset {
  const resolved = resolveTheme(value.mode, prefersDark);
  const chosen = allowedPresets(defaults).find((preset) => preset.id === value.preset);
  return chosen?.mode === resolved ? chosen : presetForMode(defaults, resolved);
}

/** The presets the list shows: allowed ones of the resolved mode. */
export function presetsForMode(defaults: ThemePanelDefaults, resolved: ResolvedTheme): readonly ThemePreset[] {
  return allowedPresets(defaults).filter((preset) => preset.mode === resolved);
}

/** The accent swatches' colours for a mode. */
export function accentColor(id: string, resolved: ResolvedTheme): string {
  const accent = THEME_ACCENTS.find((entry) => entry.id === id);
  return accent === undefined ? "" : accent[resolved];
}

/** The contrast check of a custom accent: it reads as text on the page background. */
export function checkAccent(color: string, paper: string): ContrastCheck {
  return checkContrast(color, [paper]);
}

/** The contrast check of a custom background: the ink and the accent both read on it. */
export function checkBackground(color: string, ink: string, accent: string): ContrastCheck {
  return checkContrast(color, [ink, accent]);
}

/** The colours of a value: the preset, the custom accent over it, the custom background under it. */
export function themeColors(value: ThemePanelValue, preset: ThemePreset): ThemeColors {
  const accent = value.accent === "" ? preset.accent : value.accent;
  const onAccent = value.accent === "" ? preset.onAccent : readableOn(accent);
  if (value.background === "") return { ...preset, accent, onAccent };
  const paper = value.background;
  const soft = mixColors(preset.ink, paper, 0.28);
  const muted = checkContrast(soft, [paper]).ok ? soft : preset.ink;
  return { paper, surface: paper, ink: preset.ink, muted, border: mixColors(preset.ink, paper, 0.45), accent, onAccent };
}

/** Drops a custom colour that no longer reads (a new preset or accent changed what it must read with). */
export function sanitizeValue(value: ThemePanelValue, defaults: ThemePanelDefaults, prefersDark: boolean): ThemePanelValue {
  const preset = activePreset(value, defaults, prefersDark);
  let next: ThemePanelValue = { ...value, preset: preset.id };
  if (next.accent !== "" && !checkAccent(next.accent, themeColors(next, preset).paper).ok) next = { ...next, accent: "" };
  if (next.background !== "" && !checkBackground(next.background, preset.ink, themeColors({ ...next, background: "" }, preset).accent).ok) {
    next = { ...next, background: "" };
  }
  return next;
}

/** A stored or foreign value made safe: unknown fields and bad colours fall back to the brand default. */
export function normalizeValue(raw: unknown, defaults: ThemePanelDefaults): ThemePanelValue {
  const base = defaultValue(defaults);
  if (typeof raw !== "object" || raw === null) return base;
  const text = (key: string): string => {
    const found: unknown = Reflect.get(raw, key);
    return typeof found === "string" ? found : "";
  };
  const mode: unknown = Reflect.get(raw, "mode");
  const preset = allowedPresets(defaults).find((entry) => entry.id === text("preset"));
  return {
    mode: isThemePreference(mode) ? mode : base.mode,
    preset: preset?.id ?? base.preset,
    accent: normalizeHex(text("accent")) ?? "",
    background: normalizeHex(text("background")) ?? "",
  };
}

function safeStorage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

/** The remembered choice, or `undefined` when nothing is stored or storage is blocked. */
export function readPanelValue(key: string, defaults: ThemePanelDefaults, storage: Pick<Storage, "getItem"> | undefined = safeStorage()): ThemePanelValue | undefined {
  try {
    const raw = storage?.getItem(key);
    return raw === null || raw === undefined ? undefined : normalizeValue(JSON.parse(raw), defaults);
  } catch {
    return undefined;
  }
}

/** Remembers the choice; `undefined` forgets it (Reset), so the brand default is followed again. */
export function writePanelValue(key: string, value: ThemePanelValue | undefined, storage: Pick<Storage, "setItem" | "removeItem"> | undefined = safeStorage()): void {
  try {
    if (value === undefined) {
      storage?.removeItem(key);
      storage?.removeItem(panelPaintKey(key));
    } else storage?.setItem(key, JSON.stringify(value));
  } catch {
    // Not remembered; the page still works.
  }
}

/** Where a value is painted: an element and whether the OS asks for dark (for the `system` mode). */
export interface PanelTarget {
  root: HTMLElement;
  prefersDark: boolean;
}

/** Sets `data-theme`, `color-scheme` and the colour variables on the target; returns the colours applied. */
export function applyPanelValue(value: ThemePanelValue, defaults: ThemePanelDefaults, target: PanelTarget): ThemeColors {
  const { root, prefersDark } = target;
  const paint = panelPaint(value, defaults, prefersDark);
  root.setAttribute("data-theme", paint.t);
  root.style.colorScheme = paint.t;
  for (const [name, color] of Object.entries(paint.v)) root.style.setProperty(name, color);
  return paint.colors;
}

/** What the first-paint script sets: the resolved theme and the colour variables. */
interface PanelPaint {
  t: ResolvedTheme;
  v: Record<string, string>;
}

function panelPaint(value: ThemePanelValue, defaults: ThemePanelDefaults, prefersDark: boolean): PanelPaint & { colors: ThemeColors } {
  const preset = activePreset(value, defaults, prefersDark);
  const colors = themeColors(value, preset);
  const vars = THEME_PANEL_VARS;
  const v = {
    [vars.paper]: colors.paper,
    [vars.surface]: colors.surface,
    [vars.ink]: colors.ink,
    [vars.muted]: colors.muted,
    [vars.border]: colors.border,
    [vars.accent]: colors.accent,
    [vars.fill]: colors.accent,
    [vars.onAccent]: colors.onAccent,
  };
  return { t: preset.mode, v, colors };
}

/** The key of the paint cache that belongs to a panel key. */
export function panelPaintKey(key: string): string {
  return `${key}.paint`;
}

/**
 * Remembers the painted colours of a value for both OS modes, so `themePanelInitScript` can set them before the first
 * paint without the preset tables. Written with the value; `applyStoredPanelValue` refreshes it at every start.
 */
export function writePanelPaint(key: string, value: ThemePanelValue, defaults: ThemePanelDefaults): void {
  const storage = safeStorage();
  const light = panelPaint(value, defaults, false);
  const dark = panelPaint(value, defaults, true);
  try {
    storage?.setItem(panelPaintKey(key), JSON.stringify({ m: value.mode, l: { t: light.t, v: light.v }, d: { t: dark.t, v: dark.v } }));
  } catch {
    // Not remembered; the page paints after start instead.
  }
}

/**
 * A blocking script for `<head>`, after `themeInitScript` or alone: sets `data-theme`, `color-scheme` and the colour
 * variables of the remembered panel choice before the first paint, so a chosen preset does not flash the default.
 * Nothing stored (or the brand default, which `Reset` leaves unstored) changes nothing. As with `themeInitScript`,
 * a CSP needs the script's sha256 hash.
 */
export function themePanelInitScript(key: string = DEFAULT_THEME_PANEL_KEY): string {
  const quoted = JSON.stringify(panelPaintKey(key)).replace(/</g, "\\u003c");
  return (
    `(function(){try{var s=localStorage.getItem(${quoted});if(!s)return;var p=JSON.parse(s);` +
    `var d=false;try{d=matchMedia("(prefers-color-scheme: dark)").matches}catch(e){}` +
    `var c=p.m==="dark"||(p.m!=="light"&&d)?p.d:p.l;if(!c||!c.v)return;` +
    `var r=document.documentElement;r.setAttribute("data-theme",c.t);r.style.colorScheme=c.t;` +
    `for(var k in c.v)r.style.setProperty(k,c.v[k])}catch(e){}})();`
  );
}

/** Removes the variables again (the panel is gone, the app's own stylesheet rules). */
export function clearPanelVars(root: HTMLElement): void {
  for (const name of Object.values(THEME_PANEL_VARS)) root.style.removeProperty(name);
}

/** The part of an extension's storage area (`chrome.storage.local`, `browser.storage.sync`) the panel uses. */
export interface ExtensionStorageArea {
  get(key: string): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(key: string): Promise<void>;
  /** When present, a change made by another window of the extension is followed. */
  onChanged?: {
    addListener(listener: (changes: Record<string, { newValue?: unknown }>) => void): void;
    removeListener(listener: (changes: Record<string, { newValue?: unknown }>) => void): void;
  };
}

/** The choice remembered in an extension's storage, or `undefined` when nothing is stored or the read fails. */
export async function readExtensionPanelValue(area: ExtensionStorageArea, key: string, defaults: ThemePanelDefaults): Promise<ThemePanelValue | undefined> {
  try {
    const raw = (await area.get(key))[key];
    return raw === undefined || raw === null ? undefined : normalizeValue(raw, defaults);
  } catch {
    return undefined;
  }
}

/** Remembers the choice in an extension's storage; `undefined` forgets it (Reset). A failed write is not an error. */
export async function writeExtensionPanelValue(area: ExtensionStorageArea, key: string, value: ThemePanelValue | undefined): Promise<void> {
  try {
    if (value === undefined) await area.remove(key);
    else await area.set({ [key]: value });
  } catch {
    // Not remembered in the extension; the page's own storage still holds it.
  }
}

/**
 * Copies a choice read from extension storage into the page's own storage (value and first-paint cache), so the head
 * script and a window opened later start on it. `undefined` forgets it, like Reset.
 */
export function adoptPanelValue(key: string, value: ThemePanelValue | undefined, defaults: ThemePanelDefaults): void {
  writePanelValue(key, value);
  if (value !== undefined) writePanelPaint(key, value, defaults);
}

/** What `exportPanelValue` writes: the choice, and the colour variables it paints in each mode. */
export interface ExportedTheme {
  format: "evocaslab-theme";
  version: 1;
  value: ThemePanelValue;
  variables: { light: Record<string, string>; dark: Record<string, string> };
}

/** The choice as JSON text to save or share: it holds the value (to import it again) and the painted variables. */
export function exportPanelValue(value: ThemePanelValue, defaults: ThemePanelDefaults): string {
  const light = panelPaint(value, defaults, false);
  const dark = panelPaint(value, defaults, true);
  const out: ExportedTheme = { format: "evocaslab-theme", version: 1, value, variables: { light: light.v, dark: dark.v } };
  return `${JSON.stringify(out, null, 2)}\n`;
}

/** A choice read back from `exportPanelValue` text; `undefined` when the text is not such an export. */
export function importPanelValue(text: string, defaults: ThemePanelDefaults): ThemePanelValue | undefined {
  try {
    const raw: unknown = JSON.parse(text);
    if (typeof raw !== "object" || raw === null || Reflect.get(raw, "format") !== "evocaslab-theme") return undefined;
    return sanitizeValue(normalizeValue(Reflect.get(raw, "value"), defaults), defaults, systemPrefersDark());
  } catch {
    return undefined;
  }
}

/** Options of `watchStoredPanelValue`. */
export interface WatchPanelOptions extends Partial<PanelTarget> {
  /** The extension's storage area that holds the choice; its value wins over the page's own storage at start. */
  extensionStorage?: ExtensionStorageArea;
}

/**
 * Keeps the page on the remembered choice for as long as it lives, with no panel mounted: it applies it now, follows
 * the system scheme in `system` mode, another window's change (the `storage` event, and `onChanged` of an extension
 * area) and returns a function that stops it. Call it once at app start.
 */
export function watchStoredPanelValue(key: string, defaults: ThemePanelDefaults, options: WatchPanelOptions = {}): () => void {
  const { extensionStorage: area, ...target } = options;
  const paint = (): void => void applyStoredPanelValue(key, defaults, target);
  // At start an empty area keeps the page's own value; after a change in another window, empty means Reset.
  const pull = (forget: boolean): void => {
    if (area === undefined) return;
    void readExtensionPanelValue(area, key, defaults).then((value) => {
      if (value !== undefined || forget) adoptPanelValue(key, value, defaults);
      paint();
    });
  };
  paint();
  pull(false);
  let query: MediaQueryList | undefined;
  try {
    query = globalThis.matchMedia("(prefers-color-scheme: dark)");
    query.addEventListener("change", paint);
  } catch {
    // No matchMedia: `system` stays light.
  }
  const onStorage = (event: StorageEvent): void => {
    if (event.key === null || event.key === key) paint();
  };
  const onChanged = (changes: Record<string, { newValue?: unknown }>): void => {
    if (key in changes) pull(true);
  };
  globalThis.addEventListener("storage", onStorage);
  area?.onChanged?.addListener(onChanged);
  return () => {
    query?.removeEventListener("change", paint);
    globalThis.removeEventListener("storage", onStorage);
    area?.onChanged?.removeListener(onChanged);
  };
}

/**
 * Applies the remembered choice (or the brand default) to the page without the panel: call it once at app start so a
 * chosen theme holds on every page, not only while the panel is open. Returns the value applied.
 */
export function applyStoredPanelValue(key: string, defaults: ThemePanelDefaults, target: Partial<PanelTarget> = {}): ThemePanelValue {
  const stored = readPanelValue(key, defaults);
  const value = stored ?? defaultValue(defaults);
  if (stored !== undefined) writePanelPaint(key, stored, defaults);
  applyPanelValue(value, defaults, { root: target.root ?? document.documentElement, prefersDark: target.prefersDark ?? systemPrefersDark() });
  return value;
}
