// The `ui-preset` control (src/static/appearance-presets.js) writes the choice the Vue theme panel writes: the same value
// and the same paint cache, which also keeps its generated colour table in step with the presets (docs/static-layer.md).
import axe from "axe-core";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_THEME_KEY } from "../src/theme/theme";
import { DEFAULT_THEME_PANEL_KEY, defaultValue, panelPaintCache, panelPaintKey, readPanelValue, writePanelPaint, writePanelValue } from "../src/theme/themePanelState";
import type { ThemePanelDefaults, ThemePanelValue } from "../src/theme/themePanelState";
import { THEME_PRESETS } from "../src/theme/themePresets";
import { axeOptions } from "./helpers";

const read = (path: string): string => readFileSync(resolve(process.cwd(), path), "utf8");
const appearance = read("src/static/appearance.js");
const presets = read("src/static/appearance-presets.js");
const defaults: ThemePanelDefaults = { preset: "light" };
const PAINT = panelPaintKey(DEFAULT_THEME_PANEL_KEY);
const root = document.documentElement;

const options = ["", ...THEME_PRESETS.map((preset) => preset.id)].map((id) => `<option value="${id}">${id === "" ? "This page" : id}</option>`).join("");
const markup = `<ui-appearance>
  <label><input type="radio" name="ui-contrast" value="strong" />Strong</label>
  <label>Colours <select name="ui-preset">${options}</select></label>
  <button type="button" data-reset>Reset</button>
</ui-appearance>`;

let loaded = false;

function select(): HTMLSelectElement {
  const found = document.querySelector("select");
  if (found === null) throw new Error("no preset control");
  return found;
}
function mount(): void {
  document.body.innerHTML = markup;
  if (loaded) {
    document.dispatchEvent(new CustomEvent("ui-appearance"));
    return;
  }
  (0, eval)(appearance);
  (0, eval)(presets);
  loaded = true;
}
function choose(id: string): void {
  select().value = id;
  select().dispatchEvent(new Event("change", { bubbles: true }));
}
const json = (key: string): unknown => JSON.parse(localStorage.getItem(key) ?? "null");
function stored(): ThemePanelValue {
  const value = readPanelValue(DEFAULT_THEME_PANEL_KEY, defaults);
  if (value === undefined) throw new Error("nothing stored");
  return value;
}

beforeEach(() => {
  localStorage.clear();
  for (const name of ["data-theme", "data-contrast", "style"]) root.removeAttribute(name);
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => undefined }));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

describe("ui-preset", () => {
  it.each(THEME_PRESETS.map((preset) => [preset.id, preset] as const))("%s paints and caches what the Vue panel would", (id, preset) => {
    // Both schemes chosen, so the cache has all four entries to compare.
    const other = preset.mode === "light" ? "midnight" : "mint";
    mount();
    choose(other);
    choose(id);
    const value = stored();
    expect(value.mode).toBe(preset.mode);
    expect(value[preset.mode].preset).toBe(id);
    expect(json(PAINT)).toEqual(JSON.parse(panelPaintCache(value, defaults)));
    expect(localStorage.getItem(DEFAULT_THEME_KEY)).toBe(preset.mode);
    expect(root.getAttribute("data-theme")).toBe(preset.mode);
    expect(root.style.getPropertyValue("--ui-paper")).toBe(preset.paper);
    expect(select().value).toBe(id);
  });

  it("shows what the Vue panel saved, and keeps the other scheme when it changes one", () => {
    const base = defaultValue(defaults);
    const saved: ThemePanelValue = { ...base, mode: "light", light: { ...base.light, preset: "mint" }, dark: { ...base.dark, preset: "matrix", accent: "#4ADE80" } };
    writePanelValue(DEFAULT_THEME_PANEL_KEY, saved);
    writePanelPaint(DEFAULT_THEME_PANEL_KEY, saved, defaults);
    mount();
    expect(select().value).toBe("mint");
    choose("cyber");
    expect(stored().dark).toEqual(saved.dark);
    expect(stored().light.preset).toBe("cyber");
  });

  it("keeps a flat v1 choice as the block of its own mode", () => {
    localStorage.setItem("ui.theme-panel.v1", JSON.stringify({ mode: "light", preset: "mint", accent: "#14532D", background: "" }));
    mount();
    choose("midnight");
    expect(localStorage.getItem(DEFAULT_THEME_PANEL_KEY)).toBeNull();
    expect(stored().light).toMatchObject({ preset: "mint", accent: "#14532D" });
    expect(stored().dark.preset).toBe("midnight");
  });

  it('"" returns the shown scheme to the page\'s own colours', () => {
    mount();
    choose("mint");
    choose("");
    expect(root.style.getPropertyValue("--ui-paper")).toBe("");
    expect(json(PAINT)).not.toHaveProperty("l");
    expect(select().value).toBe("");
  });

  it("is forgotten by Reset", () => {
    mount();
    choose("matrix");
    document.querySelector<HTMLButtonElement>("button[data-reset]")?.click();
    expect(localStorage.getItem(DEFAULT_THEME_PANEL_KEY)).toBeNull();
    expect(localStorage.getItem(PAINT)).toBeNull();
    expect(root.style.getPropertyValue("--ui-paper")).toBe("");
    expect(select().value).toBe("");
  });

  it("still paints the page when storage is blocked", () => {
    for (const method of ["getItem", "setItem", "removeItem"] as const) {
      vi.spyOn(Storage.prototype, method).mockImplementation(() => {
        throw new Error("blocked");
      });
    }
    mount();
    choose("matrix");
    expect(root.getAttribute("data-theme")).toBe("dark");
    expect(root.style.getPropertyValue("--ui-paper")).toBe("#050B07");
  });

  it("passes axe, stays plain ES2019 and under its written size", async () => {
    mount();
    const result = await axe.run(document.body, axeOptions);
    expect(result.violations).toEqual([]);
    // Also in docs/static-layer.md.
    expect(presets.length).toBeLessThan(8000);
    expect(presets).not.toMatch(/\beval\(|fetch\(|XMLHttpRequest|\?\?|\?\.|^\s*(import|export|const|let) /m);
  });
});
