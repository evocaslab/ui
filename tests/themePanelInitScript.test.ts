// The first-paint script of UiThemePanel: the remembered choice is painted before the app starts.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { clearPanelVars, defaultValue, panelPaintKey, writePanelPaint, writePanelValue } from "../src/theme/themePanelState";
import type { ThemePanelDefaults } from "../src/theme/themePanelState";
import { themePanelInitScript } from "../src/index";

const brand: ThemePanelDefaults = { preset: "light", accent: "" };
const KEY = "t.panel";
let dark = false;

function run(key?: string): void {
  new Function(themePanelInitScript(key))();
}

beforeEach(() => {
  dark = false;
  localStorage.clear();
  vi.stubGlobal("matchMedia", () => ({ matches: dark }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  clearPanelVars(document.documentElement);
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.style.colorScheme = "";
});

describe("themePanelInitScript", () => {
  it("paints the remembered preset and accent before the app starts", () => {
    const value = { ...defaultValue(brand), mode: "dark" as const, preset: "dark", accent: "#FFD28A" };
    writePanelValue(KEY, value);
    writePanelPaint(KEY, value, brand);
    run(KEY);
    const root = document.documentElement;
    expect(root.getAttribute("data-theme")).toBe("dark");
    expect(root.style.colorScheme).toBe("dark");
    expect(root.style.getPropertyValue("--ui-paper")).toBe("#111219");
    expect(root.style.getPropertyValue("--ui-primary")).toBe("#FFD28A");
  });

  it("follows the OS in system mode", () => {
    const value = { ...defaultValue(brand), mode: "system" as const };
    writePanelPaint(KEY, value, brand);
    run(KEY);
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    dark = true;
    run(KEY);
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
  });

  it("changes nothing when nothing is stored, after Reset, or when the cache is broken", () => {
    run(KEY);
    expect(document.documentElement.hasAttribute("data-theme")).toBe(false);
    writePanelPaint(KEY, defaultValue(brand), brand);
    writePanelValue(KEY, undefined);
    expect(localStorage.getItem(panelPaintKey(KEY))).toBeNull();
    localStorage.setItem(panelPaintKey(KEY), "{not json");
    expect(() => run(KEY)).not.toThrow();
    expect(document.documentElement.hasAttribute("data-theme")).toBe(false);
  });

  it("escapes the key into the script", () => {
    const script = themePanelInitScript('a"</script><b');
    expect(script).not.toContain("</script>");
    expect(() => new Function(script)()).not.toThrow();
  });
});
