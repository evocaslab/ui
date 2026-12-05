import type { ResolvedTheme } from "./theme";

/** One named token set over the colour roles of `brand.yaml`; a preset is light or dark, never both. */
export interface ThemePreset {
  id: string;
  mode: ResolvedTheme;
  paper: string;
  surface: string;
  ink: string;
  muted: string;
  border: string;
  /** The accent as text and as a fill (it reads on `paper`; `onAccent` reads on it). */
  accent: string;
  onAccent: string;
}

/** The CSS variables a preset writes (the role names of `brand.yaml` with the `--ui-` prefix). */
export const THEME_PANEL_VARS = {
  paper: "--ui-paper",
  surface: "--ui-surface",
  ink: "--ui-ink",
  muted: "--ui-muted",
  border: "--ui-border-strong",
  accent: "--ui-primary-text",
  fill: "--ui-primary",
  onAccent: "--ui-on-primary",
} as const;

/** The brand's light roles; also the last resort when a config names nothing usable. */
export const DEFAULT_PRESET: ThemePreset = { id: "light", mode: "light", paper: "#F6F7FB", surface: "#FFFFFF", ink: "#14151F", muted: "#545868", border: "#7B7F92", accent: "#8A4D00", onAccent: "#FFFFFF" };

export const THEME_PRESETS: readonly ThemePreset[] = [
  DEFAULT_PRESET,
  { id: "lavender", mode: "light", paper: "#F5F1FB", surface: "#FFFFFF", ink: "#1E1530", muted: "#5A4E70", border: "#7E7396", accent: "#6B21A8", onAccent: "#FFFFFF" },
  { id: "cyber", mode: "light", paper: "#EEF6FA", surface: "#FFFFFF", ink: "#0B1B26", muted: "#44586A", border: "#6C8294", accent: "#0B5FA5", onAccent: "#FFFFFF" },
  { id: "mint", mode: "light", paper: "#EFF8F3", surface: "#FFFFFF", ink: "#10241A", muted: "#4A5F54", border: "#6F8A7B", accent: "#1B6B45", onAccent: "#FFFFFF" },
  { id: "dark", mode: "dark", paper: "#111219", surface: "#1A1C26", ink: "#ECEEF8", muted: "#A9AEC4", border: "#878CA3", accent: "#FFD28A", onAccent: "#2B1A00" },
  { id: "purple-night", mode: "dark", paper: "#17101F", surface: "#221830", ink: "#F1EAFB", muted: "#B9ABD0", border: "#8E7FA8", accent: "#D2B4FF", onAccent: "#1E0D38" },
  { id: "midnight", mode: "dark", paper: "#0B1426", surface: "#13203A", ink: "#E8EFFB", muted: "#A4B3CC", border: "#7F92B0", accent: "#8DB8FF", onAccent: "#04152E" },
  { id: "matrix", mode: "dark", paper: "#050B07", surface: "#0D1A11", ink: "#D5F5DD", muted: "#8FC09B", border: "#5E9A6E", accent: "#4ADE80", onAccent: "#03150A" },
  { id: "crimson", mode: "dark", paper: "#180B0D", surface: "#261215", ink: "#FBE9EA", muted: "#CBA3A6", border: "#A07276", accent: "#FF8A92", onAccent: "#2E0509" },
];

/** A named accent with a value for each mode, so each reads on the presets of its mode. */
export interface ThemeAccent {
  id: string;
  light: string;
  dark: string;
}

export const THEME_ACCENTS: readonly ThemeAccent[] = [
  { id: "blue", light: "#1D4ED8", dark: "#7AA2FF" },
  { id: "green", light: "#166534", dark: "#4ADE80" },
  { id: "red", light: "#B91C1C", dark: "#FF8A80" },
  { id: "purple", light: "#7E22CE", dark: "#C4A1FF" },
  { id: "orange", light: "#9A3412", dark: "#FFB066" },
  { id: "teal", light: "#0F766E", dark: "#2DD4BF" },
  { id: "pink", light: "#BE185D", dark: "#F472B6" },
];

export function presetById(id: string): ThemePreset | undefined {
  return THEME_PRESETS.find((preset) => preset.id === id);
}
