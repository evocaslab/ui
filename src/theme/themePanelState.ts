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

export function allowedPresets(defaults: ThemePanelDefaults): readonly ThemePreset[] {
  const ids = defaults.allowedPresets ?? [];
  const list = THEME_PRESETS.filter((preset) => ids.includes(preset.id));
  return list.length > 0 ? list : THEME_PRESETS;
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
    if (value === undefined) storage?.removeItem(key);
    else storage?.setItem(key, JSON.stringify(value));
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
  const preset = activePreset(value, defaults, prefersDark);
  const colors = themeColors(value, preset);
  root.setAttribute("data-theme", preset.mode);
  root.style.colorScheme = preset.mode;
  const vars = THEME_PANEL_VARS;
  const pairs: [string, string][] = [
    [vars.paper, colors.paper],
    [vars.surface, colors.surface],
    [vars.ink, colors.ink],
    [vars.muted, colors.muted],
    [vars.border, colors.border],
    [vars.accent, colors.accent],
    [vars.fill, colors.accent],
    [vars.onAccent, colors.onAccent],
  ];
  for (const [name, color] of pairs) root.style.setProperty(name, color);
  return colors;
}

/** Removes the variables again (the panel is gone, the app's own stylesheet rules). */
export function clearPanelVars(root: HTMLElement): void {
  for (const name of Object.values(THEME_PANEL_VARS)) root.style.removeProperty(name);
}

/**
 * Applies the remembered choice (or the brand default) to the page without the panel: call it once at app start so a
 * chosen theme holds on every page, not only while the panel is open. Returns the value applied.
 */
export function applyStoredPanelValue(key: string, defaults: ThemePanelDefaults, target: Partial<PanelTarget> = {}): ThemePanelValue {
  const value = readPanelValue(key, defaults) ?? defaultValue(defaults);
  applyPanelValue(value, defaults, { root: target.root ?? document.documentElement, prefersDark: target.prefersDark ?? systemPrefersDark() });
  return value;
}
