// The colour layers of tokens.css: 11-step OKLCH scales, semantic aliases on top, components reading only the aliases,
// and WCAG AA for every text/background pair in light and dark (4.5:1 text, 3:1 UI), the theme presets included.
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { AA_TEXT, contrastRatio, UI_CONTRAST_DEFAULT } from "../src/theme/themeColors";
import { THEME_ACCENTS, THEME_PANEL_VARS, THEME_PRESETS } from "../src/theme/themePresets";
import { themeColors } from "../src/theme/themePanelState";
import { paint, themeTokens } from "./tokenColors";
import type { Theme } from "./tokenColors";

const read = (path: string): string => readFileSync(resolve(process.cwd(), path), "utf8");
const css = read("src/tokens.css");
const THEMES: readonly Theme[] = ["light", "dark"];
const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
const HUES = ["neutral", "brand", "red"];

const BACKGROUNDS = ["paper", "surface", "surface-sunken"];
const TEXT = ["ink", "muted", "primary-text", "danger"];
const UI = ["border-strong", "focus", "primary", "danger"];

const colorOf = (theme: Theme) => {
  const tokens = themeTokens(css, theme);
  return (role: string): string => paint(`var(--ui-${role})`, tokens, theme);
};

describe("colour scales", () => {
  it("are 11 OKLCH steps per hue, lighter to darker", () => {
    const tokens = themeTokens(css, "light");
    for (const hue of HUES) {
      const lightness = STEPS.map((step) => Number(/^oklch\(([\d.]+)%/.exec(tokens.get(`--ui-${hue}-${String(step)}`) ?? "")?.[1]));
      expect(lightness.every((value) => value >= 0), `${hue} has all 11 steps`).toBe(true);
      expect([...lightness].sort((a, b) => b - a), `${hue} order`).toEqual(lightness);
    }
  });

  it("the semantic layer is aliases only, and a theme swaps only it", () => {
    const names = [...Object.values(THEME_PANEL_VARS), "--ui-surface-sunken", "--ui-focus", "--ui-danger"];
    for (const theme of THEMES) {
      const tokens = themeTokens(css, theme);
      for (const name of names) expect(tokens.get(name), `${theme} ${name}`).toMatch(/^(var|light-dark)\(/);
    }
    const dark = css.slice(css.indexOf("@media (prefers-color-scheme: dark)"));
    expect(dark).not.toMatch(/--ui-(white|neutral|brand|red)(-\d+)?:/);
    for (const name of Object.values(THEME_PANEL_VARS)) expect(name).not.toMatch(/--ui-(white|neutral|brand|red)(-\d+)?$/);
  });

  it("no component reads a scale step", () => {
    const own = new Set(["tokens.css", "tokens.json", "static/tokens.css"]);
    const files = readdirSync(resolve(process.cwd(), "src"), { recursive: true, encoding: "utf8" })
      .filter((file) => /\.(css|vue|ts|js)$/.test(file) && !own.has(file));
    expect(files.length).toBeGreaterThan(50);
    const offenders = files.filter((file) => /var\(\s*--ui-(white|(neutral|brand|red)-\d)/.test(read(`src/${file}`)));
    expect(offenders).toEqual([]);
  });
});

describe.each(THEMES)("WCAG AA in the %s theme", (theme) => {
  const color = colorOf(theme);

  it.each(TEXT.flatMap((text) => BACKGROUNDS.map((background) => [text, background] as const)))("%s text on %s", (text, background) => {
    expect(contrastRatio(color(text), color(background))).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it("on-primary text on primary", () => {
    expect(contrastRatio(color("on-primary"), color("primary"))).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it.each(UI.flatMap((ui) => BACKGROUNDS.map((background) => [ui, background] as const)))("%s as a UI part on %s", (ui, background) => {
    expect(contrastRatio(color(ui), color(background))).toBeGreaterThanOrEqual(UI_CONTRAST_DEFAULT);
  });

  it("the code block's own tokens", () => {
    const code = read("src/static/code.css");
    const from = theme === "light" ? code.indexOf(".code {") : code.indexOf(':root[data-theme="dark"] .code {');
    const block = code.slice(from, code.indexOf("}", from));
    const value = (name: string): string => new RegExp(`--code-${name}: (#[0-9a-f]{6});`).exec(block)?.[1] ?? "";
    for (const text of ["ink", "key", "string", "number", "word", "comment"]) {
      expect(contrastRatio(value(text), value("bg")), text).toBeGreaterThanOrEqual(AA_TEXT);
    }
    expect(contrastRatio(value("label"), value("bar-bg")), "label").toBeGreaterThanOrEqual(AA_TEXT);
  });

  const presets = THEME_PRESETS.filter((preset) => preset.mode === theme);

  it.each(presets.map((preset) => [preset.id, preset] as const))("the preset %s, with every accent", (_id, preset) => {
    for (const accent of ["", ...THEME_ACCENTS.map((entry) => entry[theme])]) {
      const colors = themeColors({ preset: preset.id, background: "", foreground: "", accent }, preset);
      // The preset writes paper, surface and the rest; the sunken surface and danger stay the brand's.
      const backgrounds = [colors.paper, colors.surface, color("surface-sunken")];
      for (const background of backgrounds) {
        for (const text of [colors.ink, colors.muted, color("danger")]) expect(contrastRatio(text, background)).toBeGreaterThanOrEqual(AA_TEXT);
        expect(contrastRatio(colors.border, background)).toBeGreaterThanOrEqual(UI_CONTRAST_DEFAULT);
      }
      for (const background of [colors.paper, colors.surface]) expect(contrastRatio(colors.accent, background)).toBeGreaterThanOrEqual(AA_TEXT);
      expect(contrastRatio(colors.onAccent, colors.accent)).toBeGreaterThanOrEqual(AA_TEXT);
    }
  });
});
