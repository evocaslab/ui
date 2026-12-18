// ThemePanelDefaults.brandAccent: the app's colour for the buttons and links of the presets `light` and `dark`.
import { afterEach, describe, expect, it } from "vitest";

import { applyStoredPanelValue, contrastRatio, THEME_PRESETS } from "../src";
import type { ThemePanelDefaults } from "../src";

const html = document.documentElement;
const brand: ThemePanelDefaults = { preset: "light", mode: "system", brandAccent: { light: "#1A5FB4", dark: "#8AB4F8" } };
const apply = (defaults: ThemePanelDefaults, prefersDark: boolean) => applyStoredPanelValue("test.brand-accent", defaults, { root: html, prefersDark });
const variable = (name: string) => html.style.getPropertyValue(name);

afterEach(() => {
  localStorage.clear();
  html.removeAttribute("style");
  html.removeAttribute("data-theme");
});

describe("brandAccent", () => {
  it.each([
    { dark: false, preset: "light", accent: "#1A5FB4", on: "#FFFFFF" },
    { dark: true, preset: "dark", accent: "#8AB4F8", on: "#000000" },
  ])("colours buttons and links of the $preset preset", ({ dark, preset, accent, on }) => {
    apply(brand, dark);
    expect(variable("--ui-primary")).toBe(accent);
    expect(variable("--ui-primary-text")).toBe(accent);
    expect(variable("--ui-on-primary")).toBe(on);
    const paper = THEME_PRESETS.find((entry) => entry.id === preset)?.paper ?? "";
    expect(contrastRatio(accent, paper)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(accent, on)).toBeGreaterThanOrEqual(4.5);
  });

  it("leaves another preset its own accent", () => {
    apply({ ...brand, preset: "mint", mode: "light" }, false);
    expect(variable("--ui-primary")).toBe("#1B6B45");
  });

  it("keeps the preset's own accent for a malformed colour", () => {
    apply({ ...brand, brandAccent: { light: "blue", dark: "#8AB4F8" } }, false);
    expect(variable("--ui-primary")).toBe("#8A4D00");
  });
});
