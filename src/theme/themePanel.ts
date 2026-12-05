import { normalizeHex } from "../forms/colorField";
import type { ThemePreference } from "./theme";

/** The five colours of a preset, `#RRGGBB`. */
export interface ThemeTokens {
  background: string;
  surface: string;
  text: string;
  accent: string;
  border: string;
}

/** A named token set; `scheme` says whether it is a light or a dark look, so the mode toggle can filter the list. */
export interface ThemePreset {
  id: string;
  name: string;
  scheme: "light" | "dark";
  tokens: ThemeTokens;
}

export interface ThemeAccent {
  name: string;
  /** `#RRGGBB`. */
  color: string;
}

/** What `UiThemePanel` binds with `v-model`; `accent` and `background` are the user's custom colours, when set. */
export interface ThemePanelValue {
  mode: ThemePreference;
  preset: string;
  accent?: string | undefined;
  background?: string | undefined;
}

/** Every user-visible string of `UiThemePanel`; `{c}` is a colour, `{r}` a ratio, `{v}` a verdict. */
export interface ThemePanelText {
  title: string;
  mode: string;
  presets: string;
  accent: string;
  background: string;
  reset: string;
  preview: string;
  sample: string;
  link: string;
  accentRefused: string;
  backgroundRefused: string;
  useNearest: string;
  noNearest: string;
  ratio: string;
}

export const DEFAULT_THEME_PANEL_TEXT: ThemePanelText = {
  title: "Theme and colours",
  mode: "Mode",
  presets: "Preset",
  accent: "Accent colour",
  background: "Custom background",
  reset: "Reset to the default",
  preview: "Preview",
  sample: "Sample button",
  link: "A link",
  accentRefused: "{c} is refused: contrast with the background is {r}:1, AA needs 4.5:1.",
  backgroundRefused: "{c} is refused: the text or the accent on it falls below 4.5:1 (lowest {r}:1).",
  useNearest: "Use {c}",
  noNearest: "No colour near it passes.",
  ratio: "Accent on background: {r}:1 ({v}).",
};

/** WCAG 2.x AA for normal text. */
export const MIN_CONTRAST = 4.5;

/** Neutral presets that ship with the library; an app passes its own (from its brand config) to replace them. */
export const DEFAULT_THEME_PRESETS: readonly ThemePreset[] = [
  { id: "light", name: "Light", scheme: "light", tokens: { background: "#F6F7FB", surface: "#FFFFFF", text: "#1B1D26", accent: "#A85F00", border: "#6B7080" } },
  { id: "mint", name: "Mint", scheme: "light", tokens: { background: "#F0F8F4", surface: "#FFFFFF", text: "#13261D", accent: "#0F6B4A", border: "#5B7A6C" } },
  { id: "cyber", name: "Cyber", scheme: "light", tokens: { background: "#F2F4FF", surface: "#FFFFFF", text: "#14163A", accent: "#4B3FD1", border: "#6A6E9A" } },
  { id: "dark", name: "Dark", scheme: "dark", tokens: { background: "#111219", surface: "#1B1D28", text: "#ECEEF5", accent: "#FFB43A", border: "#8E93A8" } },
  { id: "midnight", name: "Midnight blue", scheme: "dark", tokens: { background: "#0B1530", surface: "#13204A", text: "#E6ECFF", accent: "#7FB0FF", border: "#8FA0CC" } },
  { id: "matrix", name: "Matrix green", scheme: "dark", tokens: { background: "#06120A", surface: "#0E2014", text: "#D6F5DF", accent: "#3DDC84", border: "#6FA283" } },
];

/** Named accent swatches that ship with the library; an app passes its brand accent first. */
export const DEFAULT_THEME_ACCENTS: readonly ThemeAccent[] = [
  { name: "Amber", color: "#A85F00" },
  { name: "Indigo", color: "#4B3FD1" },
  { name: "Green", color: "#0F6B4A" },
  { name: "Crimson", color: "#B3261E" },
  { name: "Teal", color: "#00695C" },
  { name: "Plum", color: "#8E2A8B" },
];

interface Rgb {
  r: number;
  g: number;
  b: number;
}

function toRgb(hex: string): Rgb {
  const digits = normalizeHex(hex)?.slice(1) ?? "000000";
  return { r: parseInt(digits.slice(0, 2), 16), g: parseInt(digits.slice(2, 4), 16), b: parseInt(digits.slice(4, 6), 16) };
}

function toHex({ r, g, b }: Rgb): string {
  return `#${[r, g, b].map((n) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

function channel(value: number): number {
  const s = value / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

/** WCAG relative luminance of a `#RRGGBB` colour. */
export function luminance(hex: string): number {
  const { r, g, b } = toRgb(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** WCAG contrast ratio, 1 to 21. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}

/** Black or white, whichever reads better on `color` (the label colour on an accent fill). */
export function readableOn(color: string): string {
  return contrastRatio(color, "#FFFFFF") >= contrastRatio(color, "#000000") ? "#FFFFFF" : "#000000";
}

function mix(from: Rgb, to: Rgb, amount: number): Rgb {
  return { r: from.r + (to.r - from.r) * amount, g: from.g + (to.g - from.g) * amount, b: from.b + (to.b - from.b) * amount };
}

/**
 * The colour closest to `color` (by how far it moves towards white or black) for which `passes` holds, or `undefined`
 * when none does. Returns `color` itself when it already passes.
 */
export function nearestPassing(color: string, passes: (candidate: string) => boolean): string | undefined {
  const start = normalizeHex(color);
  if (start === null) return undefined;
  if (passes(start)) return start;
  const from = toRgb(start);
  for (let step = 1; step <= 100; step += 1) {
    for (const target of [{ r: 255, g: 255, b: 255 }, { r: 0, g: 0, b: 0 }]) {
      const candidate = toHex(mix(from, target, step / 100));
      if (passes(candidate)) return candidate;
    }
  }
  return undefined;
}

/** Look a preset up; the first one when `id` is unknown, `undefined` for an empty list. */
export function findPreset(presets: readonly ThemePreset[], id: string): ThemePreset | undefined {
  return presets.find((preset) => preset.id === id) ?? presets[0];
}

/**
 * The tokens a value stands for: the preset, then the user's custom background and accent on top. A custom colour
 * that fails AA against the rest is ignored, so a stored value can never make the page unreadable.
 */
export function resolveThemeTokens(value: ThemePanelValue, presets: readonly ThemePreset[]): ThemeTokens | undefined {
  const preset = findPreset(presets, value.preset);
  if (preset === undefined) return undefined;
  const tokens = { ...preset.tokens };
  const background = value.background === undefined ? null : normalizeHex(value.background);
  if (background !== null && contrastRatio(tokens.text, background) >= MIN_CONTRAST) tokens.background = background;
  const accent = value.accent === undefined ? null : normalizeHex(value.accent);
  if (accent !== null && contrastRatio(accent, tokens.background) >= MIN_CONTRAST) tokens.accent = accent;
  return tokens;
}

/** The CSS custom properties of a token set, over the variables the components already read. */
export function themeTokenVars(tokens: ThemeTokens): Record<string, string> {
  return {
    "--color-paper": tokens.background,
    "--color-surface": tokens.surface,
    "--ui-surface": tokens.surface,
    "--color-ink": tokens.text,
    "--ui-on-surface": tokens.text,
    "--color-primary": tokens.accent,
    "--color-primary-text": tokens.accent,
    "--color-on-primary": readableOn(tokens.accent),
    "--color-border-strong": tokens.border,
  };
}

/** Apply a value to `root` (default `<html>`): sets `data-theme-preset` and the token variables; returns the tokens. */
export function applyThemeTokens(value: ThemePanelValue, presets: readonly ThemePreset[], root: HTMLElement = document.documentElement): ThemeTokens | undefined {
  const tokens = resolveThemeTokens(value, presets);
  if (tokens === undefined) return undefined;
  root.setAttribute("data-theme-preset", value.preset);
  for (const [name, color] of Object.entries(themeTokenVars(tokens))) root.style.setProperty(name, color);
  return tokens;
}
