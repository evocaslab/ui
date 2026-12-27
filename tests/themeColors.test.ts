// The pure logic of UiThemePanel: contrast, the nearest passing colour, the preset tables and the value rules.
import { describe, expect, it } from "vitest";

import { AAA_TEXT, checkContrast, contrastRatio, mixColors, nearestPassing, readableOn } from "../src/theme/themeColors";
import {
  activePreset,
  allowedPresets,
  applyPanelValue,
  clearPanelVars,
  DEFAULT_THEME_PANEL_KEY,
  defaultValue,
  LEGACY_THEME_PANEL_KEY,
  normalizeValue,
  presetForMode,
  readPanelValue,
  resolveContrast,
  sanitizeValue,
  themeColors,
  writePanelValue,
} from "../src/theme/themePanelState";
import type { ThemePanelDefaults } from "../src/theme/themePanelState";
import { fillText, THEME_PANEL_TEXT } from "../src/theme/themePanelText";
import { THEME_ACCENTS, THEME_PRESETS } from "../src/theme/themePresets";

const brand: ThemePanelDefaults = { preset: "light", accent: "" };

describe("contrast", () => {
  it("matches the WCAG reference values", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
    expect(contrastRatio("#FFFFFF", "#FFFFFF")).toBeCloseTo(1, 5);
    expect(contrastRatio("#777777", "#FFFFFF")).toBeCloseTo(4.48, 2);
    expect(contrastRatio("#767676", "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
  });

  it("finds the nearest passing colour, in the direction that needs the smaller move", () => {
    const fixed = nearestPassing("#777777", ["#FFFFFF"]);
    expect(fixed).not.toBeNull();
    expect(contrastRatio(fixed ?? "", "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(fixed ?? "", "#777777")).toBeLessThan(1.1);
    expect(nearestPassing("#000000", ["#FFFFFF"])).toBe("#000000");
    expect(nearestPassing("nope", ["#FFFFFF"])).toBeNull();
  });

  it("returns null when no colour reads on every colour at once", () => {
    expect(nearestPassing("#808080", ["#FFFFFF", "#000000"], 5)).toBeNull();
  });

  it("reports ok, the lowest ratio and a suggestion", () => {
    expect(checkContrast("#1D4ED8", ["#FFFFFF"]).ok).toBe(true);
    const bad = checkContrast("#FFEE99", ["#FFFFFF", "#F6F7FB"]);
    expect(bad.ok).toBe(false);
    expect(bad.ratio).toBeLessThan(2);
    expect(contrastRatio(bad.nearest ?? "", "#F6F7FB")).toBeGreaterThanOrEqual(4.5);
  });

  it("mixes and picks readable text", () => {
    expect(mixColors("#000000", "#FFFFFF", 0.5)).toBe("#808080");
    expect(readableOn("#FFEE99")).toBe("#000000");
    expect(readableOn("#102040")).toBe("#FFFFFF");
  });
});

describe("preset tables", () => {
  it.each(THEME_PRESETS.map((preset) => [preset.id, preset] as const))("%s reads at AA", (_id, preset) => {
    expect(contrastRatio(preset.ink, preset.paper)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(preset.ink, preset.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(preset.muted, preset.paper)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(preset.muted, preset.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(preset.accent, preset.paper)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(preset.accent, preset.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(preset.onAccent, preset.accent)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(preset.border, preset.paper)).toBeGreaterThanOrEqual(3);
  });

  it("gives every accent a value that reads on every preset of its mode", () => {
    for (const accent of THEME_ACCENTS) {
      for (const preset of THEME_PRESETS) {
        expect(contrastRatio(accent[preset.mode], preset.paper), `${accent.id} on ${preset.id}`).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(accent[preset.mode], preset.surface), `${accent.id} on ${preset.id} surface`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("has a name in every language for every preset and accent", () => {
    for (const text of Object.values(THEME_PANEL_TEXT)) {
      for (const preset of THEME_PRESETS) expect(text.presetNames[preset.id], preset.id).toBeTruthy();
      for (const accent of THEME_ACCENTS) expect(text.accentNames[accent.id], accent.id).toBeTruthy();
      expect(Object.keys(text)).toEqual(Object.keys(THEME_PANEL_TEXT.en));
    }
  });

  it("fills marks and leaves unknown ones", () => {
    expect(fillText("{a} and {b}", { a: "1" })).toBe("1 and {b}");
  });
});

describe("panel value", () => {
  it("filters allowed presets and falls back to all of them", () => {
    expect(allowedPresets({ preset: "light", allowedPresets: ["light", "dark"] }).map((preset) => preset.id)).toEqual(["light", "dark"]);
    expect(allowedPresets({ preset: "light", allowedPresets: ["nope"] })).toHaveLength(THEME_PRESETS.length);
  });

  it("builds the brand default from the config with separate light and dark blocks", () => {
    expect(defaultValue({ preset: "midnight", accent: "#3d5a80" })).toEqual({
      mode: "dark",
      contrast: "system",
      light: { preset: "light", background: "", foreground: "", accent: "" },
      dark: { preset: "midnight", background: "", foreground: "", accent: "#3D5A80" },
    });
    expect(defaultValue({ preset: "midnight", mode: "system", contrast: "strong" })).toMatchObject({ mode: "system", contrast: "strong" });
    expect(defaultValue({ preset: "nope", allowedPresets: ["mint"] }).light.preset).toBe("mint");
  });

  it("opens a mode with the brand preset when it fits, else the first of that mode", () => {
    const defaults = { preset: "midnight", allowedPresets: ["light", "midnight", "matrix"] };
    expect(presetForMode(defaults, "dark").id).toBe("midnight");
    expect(presetForMode(defaults, "light").id).toBe("light");
    expect(presetForMode({ preset: "light", allowedPresets: ["light", "matrix"] }, "dark").id).toBe("matrix");
  });

  it("keeps separate light and dark presets in system mode", () => {
    const base = defaultValue(brand);
    const value = {
      ...base,
      mode: "system" as const,
      light: { ...base.light, preset: "mint" },
      dark: { ...base.dark, preset: "matrix" },
    };
    expect(activePreset(value, brand, false).id).toBe("mint");
    expect(activePreset(value, brand, true).id).toBe("matrix");
  });

  it("repairs a stored v2 value and migrates v1 without losing choices", () => {
    expect(
      normalizeValue({ mode: "x", contrast: "nope", light: { preset: "nope", accent: "red", background: "#abcdef", foreground: "#111111" } }, brand),
    ).toEqual({
      mode: "light",
      contrast: "system",
      light: { preset: "light", background: "#ABCDEF", foreground: "#111111", accent: "" },
      dark: { preset: "dark", background: "", foreground: "", accent: "" },
    });
    expect(normalizeValue({ mode: "dark", preset: "matrix", accent: "#4ade80", background: "#050b07" }, brand)).toEqual({
      mode: "dark",
      contrast: "system",
      light: { preset: "light", background: "", foreground: "", accent: "" },
      dark: { preset: "matrix", background: "#050B07", foreground: "", accent: "#4ADE80" },
    });
    expect(normalizeValue({ mode: "system", preset: "mint", accent: "#166534", background: "" }, brand)).toEqual({
      mode: "system",
      contrast: "system",
      light: { preset: "mint", background: "", foreground: "", accent: "#166534" },
      dark: { preset: "dark", background: "", foreground: "", accent: "" },
    });
    expect(normalizeValue(null, brand)).toEqual(defaultValue(brand));
  });

  it("drops a custom colour that no longer reads in either scheme", () => {
    const base = defaultValue(brand);
    const badBg = { ...base, light: { ...base.light, background: "#101010" } };
    expect(sanitizeValue(badBg, brand).light.background).toBe("");
    expect(sanitizeValue({ ...base, light: { ...base.light, background: "#FFFFFF" } }, brand).light.background).toBe("#FFFFFF");
    expect(sanitizeValue({ ...base, light: { ...base.light, accent: "#F5F5F5" } }, brand).light.accent).toBe("");
    expect(sanitizeValue({ ...base, light: { ...base.light, foreground: "#EEEEEE" } }, brand).light.foreground).toBe("");
  });

  it("derives AA-compliant muted/border for custom foreground/background and AAA 7:1 in strong contrast", () => {
    const preset = THEME_PRESETS.find((entry) => entry.id === "light");
    if (preset === undefined) throw new Error("no light preset");
    const colors = themeColors({ preset: "light", background: "#FFFFFF", foreground: "#222222", accent: "#1D4ED8" }, preset, "default");
    expect(colors.paper).toBe("#FFFFFF");
    expect(colors.ink).toBe("#222222");
    expect(colors.accent).toBe("#1D4ED8");
    expect(colors.onAccent).toBe("#FFFFFF");
    expect(contrastRatio(colors.muted, colors.paper)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(colors.border, colors.paper)).toBeGreaterThanOrEqual(3);

    const strong = themeColors({ preset: "light", background: "#FFFFFF", foreground: "#595959", accent: "#1D4ED8" }, preset, "strong");
    expect(contrastRatio(strong.ink, strong.paper)).toBeGreaterThanOrEqual(AAA_TEXT);
    expect(contrastRatio(strong.muted, strong.paper)).toBeGreaterThanOrEqual(AAA_TEXT);
    expect(contrastRatio(strong.accent, strong.paper)).toBeGreaterThanOrEqual(AAA_TEXT);
    expect(contrastRatio(strong.onAccent, strong.accent)).toBeGreaterThanOrEqual(AAA_TEXT);
    expect(contrastRatio(strong.border, strong.paper)).toBeGreaterThanOrEqual(4.5);
  });

  it("resolves contrast preference against prefers-contrast: more", () => {
    expect(resolveContrast("system", false)).toBe("default");
    expect(resolveContrast("system", true)).toBe("strong");
    expect(resolveContrast("default", true)).toBe("default");
    expect(resolveContrast("strong", false)).toBe("strong");
  });

  it("remembers, migrates legacy v1 key on read, forgets, and survives broken storage", () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key),
    };
    expect(readPanelValue("k", brand, storage)).toBeUndefined();
    const base = defaultValue(brand);
    writePanelValue("k", { ...base, light: { ...base.light, preset: "mint" } }, storage);
    expect(readPanelValue("k", brand, storage)?.light.preset).toBe("mint");
    writePanelValue("k", undefined, storage);
    expect(store.has("k")).toBe(false);
    store.set("k", "{not json");
    expect(readPanelValue("k", brand, storage)).toBeUndefined();

    // Legacy v1 key migration when v2 key is absent
    store.set(LEGACY_THEME_PANEL_KEY, JSON.stringify({ mode: "dark", preset: "midnight", accent: "#8DB8FF", background: "" }));
    const migrated = readPanelValue(DEFAULT_THEME_PANEL_KEY, brand, storage);
    expect(migrated?.mode).toBe("dark");
    expect(migrated?.dark.preset).toBe("midnight");
    expect(migrated?.dark.accent).toBe("#8DB8FF");
  });

  it("writes and clears the variables and data-contrast on a root", () => {
    const root = document.createElement("div");
    const base = defaultValue(brand);
    applyPanelValue({ ...base, mode: "dark", contrast: "strong", dark: { ...base.dark, preset: "dark" } }, brand, {
      root,
      prefersDark: false,
      prefersMoreContrast: false,
    });
    expect(root.getAttribute("data-theme")).toBe("dark");
    expect(root.getAttribute("data-contrast")).toBe("strong");
    expect(root.style.getPropertyValue("--ui-paper")).toBe("#111219");
    expect(root.style.getPropertyValue("--ui-primary")).toBe("#FFD28A");
    clearPanelVars(root);
    expect(root.style.getPropertyValue("--ui-paper")).toBe("");
    expect(root.hasAttribute("data-contrast")).toBe(false);
  });
});
