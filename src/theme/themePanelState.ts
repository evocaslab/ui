import { normalizeHex } from "../forms/colorField";
import { AAA_TEXT, AA_TEXT, checkContrast, mixColors, nearestPassing, readableOn, UI_CONTRAST_DEFAULT, UI_CONTRAST_STRONG } from "./themeColors";
import type { ContrastCheck } from "./themeColors";
import { isThemePreference, resolveTheme, systemPrefersDark } from "./theme";
import type { ResolvedTheme, ThemePreference } from "./theme";
import { PANEL_KEY, parseContrast, resolveContrast } from "./appearanceCore";
import { DEFAULT_PRESET, THEME_ACCENTS, THEME_PANEL_VARS, THEME_PRESETS } from "./themePresets";
import type { ThemePreset } from "./themePresets";

export type ThemeContrast = "default" | "strong" | "system";
export type ResolvedContrast = "default" | "strong";

export const THEME_CONTRASTS: readonly ThemeContrast[] = ["default", "strong", "system"];

/** Per-scheme colour choices; `""` for `background`, `foreground` and `accent` means "the preset's own". */
export interface ThemeSchemeValue {
  preset: string;
  /** `#RRGGBB` or `""`. */
  background: string;
  /** `#RRGGBB` or `""`. */
  foreground: string;
  /** `#RRGGBB` or `""`. */
  accent: string;
}

/** The choice of the panel (`v2`): mode, contrast and separate light/dark scheme blocks. */
export interface ThemePanelValue {
  mode: ThemePreference;
  contrast: ThemeContrast;
  light: ThemeSchemeValue;
  dark: ThemeSchemeValue;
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
  /** Contrast of the brand default; missing follows the OS (`system`). */
  contrast?: ThemeContrast;
}

/** The colours the page gets: a preset with the custom background, foreground and accent laid over it. */
export interface ThemeColors {
  paper: string;
  surface: string;
  ink: string;
  muted: string;
  border: string;
  accent: string;
  onAccent: string;
}

export const LEGACY_THEME_PANEL_KEY = "ui.theme-panel.v1";
export const DEFAULT_THEME_PANEL_KEY: string = PANEL_KEY;

export function isThemeContrast(value: unknown): value is ThemeContrast {
  return parseContrast(value) !== undefined;
}

export { resolveContrast };

/** Whether the OS asks for stronger contrast; `false` without `matchMedia`. */
export function systemPrefersMoreContrast(): boolean {
  try {
    return globalThis.matchMedia("(prefers-contrast: more)").matches;
  } catch {
    return false;
  }
}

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
  const list = allowedPresets(defaults);
  const brand = list.find((preset) => preset.id === defaults.preset) ?? presetForMode(defaults, "light");
  const lightPreset = presetForMode(defaults, "light");
  const darkPreset = presetForMode(defaults, "dark");
  const brandAccent = normalizeHex(defaults.accent ?? "") ?? "";
  return {
    mode: defaults.mode ?? brand.mode,
    contrast: defaults.contrast ?? "system",
    light: { preset: lightPreset.id, background: "", foreground: "", accent: brand.mode === "light" ? brandAccent : "" },
    dark: { preset: darkPreset.id, background: "", foreground: "", accent: brand.mode === "dark" ? brandAccent : "" },
  };
}

/** The scheme block for a resolved mode. */
export function schemeFor(value: ThemePanelValue, resolved: ResolvedTheme): ThemeSchemeValue {
  return resolved === "dark" ? value.dark : value.light;
}

/** The preset in force for a specific mode (or the resolved mode of `value`). */
export function presetForScheme(scheme: ThemeSchemeValue, defaults: ThemePanelDefaults, resolved: ResolvedTheme): ThemePreset {
  const chosen = allowedPresets(defaults).find((preset) => preset.id === scheme.preset);
  return chosen?.mode === resolved ? chosen : presetForMode(defaults, resolved);
}

/** The preset in force: the chosen one when it is allowed and fits the resolved mode, else the mode's opening preset. */
export function activePreset(value: ThemePanelValue, defaults: ThemePanelDefaults, prefersDark: boolean): ThemePreset {
  const resolved = resolveTheme(value.mode, prefersDark);
  return presetForScheme(schemeFor(value, resolved), defaults, resolved);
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
export function checkAccent(color: string, paper: string, min: number = AA_TEXT): ContrastCheck {
  return checkContrast(color, [paper], min);
}

/** The contrast check of a custom foreground: it reads as text on the page background. */
export function checkForeground(color: string, paper: string, min: number = AA_TEXT): ContrastCheck {
  return checkContrast(color, [paper], min);
}

/** The contrast check of a custom background: the ink and the accent both read on it. */
export function checkBackground(color: string, text: { ink: string; accent: string }, min: number = AA_TEXT): ContrastCheck {
  return checkContrast(color, [text.ink, text.accent], min);
}

function ensureContrast(candidate: string, need: { against: readonly string[]; min: number }, fallback: string): string {
  const { against, min } = need;
  if (checkContrast(candidate, against, min).ok) return candidate;
  return nearestPassing(candidate, against, min) ?? fallback;
}

/**
 * The colours of a scheme (or active scheme of a panel value): the preset, the custom background, foreground and accent
 * laid over it, with derived `muted` and `border` tokens guaranteed to meet AA (or AAA 7:1 / 4.5:1 UI in `strong`).
 */
export function themeColors(value: ThemePanelValue | ThemeSchemeValue, preset: ThemePreset, contrast: ResolvedContrast = "default"): ThemeColors {
  const scheme = "light" in value ? schemeFor(value, preset.mode) : value;
  const textMin = contrast === "strong" ? AAA_TEXT : AA_TEXT;
  const uiMin = contrast === "strong" ? UI_CONTRAST_STRONG : UI_CONTRAST_DEFAULT;

  const paper = scheme.background !== "" ? scheme.background : preset.paper;
  const surface = scheme.background !== "" ? scheme.background : preset.surface;
  const rawInk = scheme.foreground !== "" ? scheme.foreground : preset.ink;
  const ink = ensureContrast(rawInk, { against: [paper, surface], min: textMin }, readableOn(paper));

  const rawAccent = scheme.accent !== "" ? scheme.accent : preset.accent;
  const accent = ensureContrast(rawAccent, { against: [paper, surface], min: textMin }, rawAccent);
  const autoOnAccent = readableOn(accent);
  const onAccent =
    scheme.accent === "" && accent === preset.accent && contrast === "default"
      ? preset.onAccent
      : ensureContrast(autoOnAccent, { against: [accent], min: textMin }, autoOnAccent);

  const hasCustomSurface = scheme.background !== "" || scheme.foreground !== "";
  const rawMuted = hasCustomSurface ? mixColors(ink, paper, contrast === "strong" ? 0.16 : 0.28) : preset.muted;
  const muted = ensureContrast(rawMuted, { against: [paper, surface], min: textMin }, ink);

  const rawBorder = hasCustomSurface ? mixColors(ink, paper, 0.45) : preset.border;
  const border = ensureContrast(rawBorder, { against: [paper, surface], min: uiMin }, ink);

  return { paper, surface, ink, muted, border, accent, onAccent };
}

function sanitizeScheme(scheme: ThemeSchemeValue, preset: ThemePreset): ThemeSchemeValue {
  let next: ThemeSchemeValue = { ...scheme, preset: preset.id };
  const paper = next.background === "" ? preset.paper : next.background;
  if (next.foreground !== "" && !checkForeground(next.foreground, paper).ok) next = { ...next, foreground: "" };
  if (next.accent !== "" && !checkAccent(next.accent, paper).ok) next = { ...next, accent: "" };
  const activeInk = next.foreground === "" ? preset.ink : next.foreground;
  const activeAccent = next.accent === "" ? preset.accent : next.accent;
  if (next.background !== "" && !checkBackground(next.background, { ink: activeInk, accent: activeAccent }).ok) {
    // The custom colours passed against the dropped background: check them again against the preset paper.
    return sanitizeScheme({ ...next, background: "" }, preset);
  }
  return next;
}

/** Drops any custom colour in either scheme that no longer reads at AA against its preset. */
export function sanitizeValue(value: ThemePanelValue, defaults: ThemePanelDefaults, _prefersDark: boolean = false): ThemePanelValue {
  const lightPreset = presetForScheme(value.light, defaults, "light");
  const darkPreset = presetForScheme(value.dark, defaults, "dark");
  return {
    ...value,
    light: sanitizeScheme(value.light, lightPreset),
    dark: sanitizeScheme(value.dark, darkPreset),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(raw: Record<string, unknown>, key: string): string {
  const found = raw[key];
  return typeof found === "string" ? found : "";
}

function normalizeScheme(raw: unknown, base: ThemePanelValue, scheme: { defaults: ThemePanelDefaults; mode: ResolvedTheme }): ThemeSchemeValue {
  const { defaults, mode } = scheme;
  const fallback = base[mode];
  if (!isRecord(raw)) return fallback;
  const preset = allowedPresets(defaults).find((entry) => entry.id === readString(raw, "preset") && entry.mode === mode);
  return {
    preset: preset?.id ?? fallback.preset,
    background: normalizeHex(readString(raw, "background")) ?? "",
    foreground: normalizeHex(readString(raw, "foreground")) ?? "",
    accent: normalizeHex(readString(raw, "accent")) ?? "",
  };
}

/** A stored or foreign value (v1 or v2) made safe: migrates v1 without losing choices; bad fields fall back to brand default. */
export function normalizeValue(raw: unknown, defaults: ThemePanelDefaults): ThemePanelValue {
  const base = defaultValue(defaults);
  if (!isRecord(raw)) return base;
  const rawMode = raw["mode"];
  const mode = isThemePreference(rawMode) ? rawMode : base.mode;
  const rawContrast = raw["contrast"];
  const contrast = isThemeContrast(rawContrast) ? rawContrast : base.contrast;

  if (isRecord(raw["light"]) || isRecord(raw["dark"])) {
    return {
      mode,
      contrast,
      light: normalizeScheme(raw["light"], base, { defaults, mode: "light" }),
      dark: normalizeScheme(raw["dark"], base, { defaults, mode: "dark" }),
    };
  }

  // Only `mode` / `contrast` (written by the static `<ui-appearance>`): the schemes stay the brand default.
  if (!["preset", "accent", "background"].some((field) => field in raw)) return { mode, contrast, light: base.light, dark: base.dark };

  // v1 -> v2 migration: flat { mode, preset, accent, background }
  const presetId = readString(raw, "preset");
  const matched = allowedPresets(defaults).find((entry) => entry.id === presetId);
  const accent = normalizeHex(readString(raw, "accent")) ?? "";
  const background = normalizeHex(readString(raw, "background")) ?? "";
  const targetMode: ResolvedTheme = matched?.mode ?? (mode === "dark" ? "dark" : "light");
  const migrated: ThemeSchemeValue = {
    preset: matched?.id ?? (targetMode === "dark" ? base.dark.preset : base.light.preset),
    background,
    foreground: "",
    accent,
  };
  return {
    mode,
    contrast,
    light: targetMode === "light" ? migrated : base.light,
    dark: targetMode === "dark" ? migrated : base.dark,
  };
}

function safeStorage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

/** The remembered choice (migrating `ui.theme-panel.v1` when `v2` is absent), or `undefined` when nothing is stored. */
export function readPanelValue(key: string, defaults: ThemePanelDefaults, storage: Pick<Storage, "getItem"> | undefined = safeStorage()): ThemePanelValue | undefined {
  try {
    const raw = storage?.getItem(key) ?? (key === DEFAULT_THEME_PANEL_KEY ? storage?.getItem(LEGACY_THEME_PANEL_KEY) : null);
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
      if (key === DEFAULT_THEME_PANEL_KEY) storage?.removeItem(LEGACY_THEME_PANEL_KEY);
    } else {
      storage?.setItem(key, JSON.stringify(value));
    }
  } catch {
    // Not remembered; the page still works.
  }
}

/** Where a value is painted: an element and whether the OS asks for dark or stronger contrast. */
export interface PanelTarget {
  root: HTMLElement;
  prefersDark: boolean;
  prefersMoreContrast?: boolean;
}

/** Sets `data-theme`, `data-contrast`, `color-scheme` and the colour variables on the target; returns the colours applied. */
export function applyPanelValue(value: ThemePanelValue, defaults: ThemePanelDefaults, target: PanelTarget): ThemeColors {
  const { root, prefersDark, prefersMoreContrast = systemPrefersMoreContrast() } = target;
  const contrast = resolveContrast(value.contrast, prefersMoreContrast);
  const paint = panelPaint(value, defaults, { prefersDark, contrast });
  root.setAttribute("data-theme", paint.t);
  root.setAttribute("data-contrast", paint.c);
  root.style.colorScheme = paint.t;
  for (const [name, color] of Object.entries(paint.v)) root.style.setProperty(name, color);
  return paint.colors;
}

/** What the first-paint script sets: the resolved theme, contrast and the colour variables. */
interface PanelPaint {
  t: ResolvedTheme;
  c: ResolvedContrast;
  v: Record<string, string>;
}

function panelPaint(value: ThemePanelValue, defaults: ThemePanelDefaults, system: { prefersDark: boolean; contrast: ResolvedContrast }): PanelPaint & { colors: ThemeColors } {
  const { prefersDark, contrast } = system;
  const preset = activePreset(value, defaults, prefersDark);
  const colors = themeColors(value, preset, contrast);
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
  return { t: preset.mode, c: contrast, v, colors };
}

/** The key of the paint cache that belongs to a panel key. */
export function panelPaintKey(key: string): string {
  return `${key}.paint`;
}

/** The painted colours of a value for both OS modes and both contrast modes, as the text of the paint cache. */
export function panelPaintCache(value: ThemePanelValue, defaults: ThemePanelDefaults): string {
  // Both schemes whatever the mode, so `<ui-appearance>` can switch the mode without the colour code.
  const entry = (prefersDark: boolean, contrast: ResolvedContrast): PanelPaint => {
    const { t, c, v } = panelPaint({ ...value, mode: "system" }, defaults, { prefersDark, contrast });
    return { t, c, v };
  };
  return JSON.stringify({
    m: value.mode,
    c: value.contrast,
    l: entry(false, "default"),
    d: entry(true, "default"),
    ls: entry(false, "strong"),
    ds: entry(true, "strong"),
  });
}

/**
 * Remembers `panelPaintCache` in `localStorage`, so `themePanelInitScript` and `theme-init.js` can set the colours
 * before the first paint without the preset tables. Written with the value; `applyStoredPanelValue` refreshes it at
 * every start.
 */
export function writePanelPaint(key: string, value: ThemePanelValue, defaults: ThemePanelDefaults): void {
  try {
    safeStorage()?.setItem(panelPaintKey(key), panelPaintCache(value, defaults));
  } catch {
    // Not remembered; the page paints after start instead.
  }
}

/**
 * A blocking script for `<head>`, after `themeInitScript` or alone: sets `data-theme`, `data-contrast`, `color-scheme`
 * and the colour variables of the remembered panel choice before the first paint, so a chosen preset does not flash
 * the default. Nothing stored (or the brand default, which `Reset` leaves unstored) changes nothing. As with
 * `themeInitScript`, a CSP needs the script's sha256 hash; for `script-src 'self'` (such as MV3 extensions), load
 * `@evocaslab/ui/static/theme-init.js` instead.
 */
export function themePanelInitScript(key: string = DEFAULT_THEME_PANEL_KEY): string {
  const quoted = JSON.stringify(panelPaintKey(key)).replace(/</g, "\\u003c");
  return (
    `(function(){try{var s=localStorage.getItem(${quoted});if(!s)return;var p=JSON.parse(s);` +
    `var d=false;var sc=false;try{d=matchMedia("(prefers-color-scheme: dark)").matches}catch(e){}` +
    `try{sc=matchMedia("(prefers-contrast: more)").matches}catch(e){}` +
    `var dk=p.m==="dark"||(p.m!=="light"&&d);` +
    `var st=p.c==="strong"||(p.c!=="default"&&sc);` +
    `var c=(st?(dk?p.ds:p.ls):null)||(dk?p.d:p.l);if(!c||!c.v)return;` +
    `var r=document.documentElement;r.setAttribute("data-theme",c.t);if(c.c)r.setAttribute("data-contrast",c.c);r.style.colorScheme=c.t;` +
    `for(var k in c.v)r.style.setProperty(k,c.v[k])}catch(e){}})();`
  );
}

/** Removes the variables and contrast attribute again (the panel is gone, the app's own stylesheet rules). */
export function clearPanelVars(root: HTMLElement): void {
  for (const name of Object.values(THEME_PANEL_VARS)) root.style.removeProperty(name);
  root.removeAttribute("data-contrast");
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
  // The export must not depend on this machine's contrast setting: only an explicit `strong` exports strong colours.
  const contrast = resolveContrast(value.contrast, false);
  // Both schemes whatever the mode: with `light` or `dark` the paint ignores `prefersDark`.
  const both: ThemePanelValue = { ...value, mode: "system" };
  const light = panelPaint(both, defaults, { prefersDark: false, contrast });
  const dark = panelPaint(both, defaults, { prefersDark: true, contrast });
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
  let stopped = false;
  // At start an empty area keeps the page's own value; after a change in another window, empty means Reset.
  const pull = (forget: boolean): void => {
    if (area === undefined) return;
    void readExtensionPanelValue(area, key, defaults).then((value) => {
      if (stopped) return;
      if (value !== undefined || forget) adoptPanelValue(key, value, defaults);
      paint();
    });
  };
  paint();
  pull(false);
  const queries: MediaQueryList[] = [];
  for (const media of ["(prefers-color-scheme: dark)", "(prefers-contrast: more)"]) {
    try {
      const query = globalThis.matchMedia(media);
      query.addEventListener("change", paint);
      queries.push(query);
    } catch {
      // No matchMedia: `system` stays light, default contrast.
    }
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
    stopped = true;
    for (const query of queries) query.removeEventListener("change", paint);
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
  applyPanelValue(value, defaults, {
    root: target.root ?? document.documentElement,
    prefersDark: target.prefersDark ?? systemPrefersDark(),
    prefersMoreContrast: target.prefersMoreContrast ?? systemPrefersMoreContrast(),
  });
  return value;
}
