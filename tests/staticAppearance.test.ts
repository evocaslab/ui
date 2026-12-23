// `<ui-appearance>` (src/static/appearance.js) and the Vue theme panel keep one choice: the same keys and formats, and nothing
// the panel saved (presets, colour overrides) is lost (docs/static-layer.md).
import axe from "axe-core";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_THEME_KEY } from "../src/theme/theme";
import { APPEARANCE_KEY } from "../src/theme/appearanceCore";
import { DEFAULT_THEME_PANEL_KEY, defaultValue, panelPaintKey, readPanelValue, writePanelPaint, writePanelValue } from "../src/theme/themePanelState";
import type { ThemePanelDefaults, ThemePanelValue } from "../src/theme/themePanelState";
import { axeOptions } from "./helpers";

const read = (path: string): string => readFileSync(resolve(process.cwd(), path), "utf8");
const ui = read("src/static/ui.js");
const appearance = read("src/static/appearance.js");
const init = read("src/static/theme-init.js");
const brand: ThemePanelDefaults = { preset: "light", accent: "#7A1F5C" };
const PAINT = panelPaintKey(DEFAULT_THEME_PANEL_KEY);

const radios = (name: string, values: string[]): string =>
  values.map((value) => `<label><input type="radio" name="${name}" value="${value}" />${value}</label>`).join("");
const markup = `<ui-appearance>
  <fieldset><legend>Theme</legend>${radios("ui-mode", ["light", "dark", "system"])}</fieldset>
  <fieldset><legend>Contrast</legend>${radios("ui-contrast", ["default", "strong", "system"])}</fieldset>
  <label>Font size <select name="ui-font-size"><option value="1">100 %</option><option value="1.25">125 %</option></select></label>
  <label><input type="checkbox" name="ui-motion" />Reduce motion</label>
  <button type="button" data-reset>Reset</button>
</ui-appearance>`;

let moreContrast = false;
let loaded = false;

function mount(): void {
  document.body.innerHTML = markup;
  if (!loaded) {
    (0, eval)(ui);
    (0, eval)(appearance);
    loaded = true;
  }
}
function control(selector: string): HTMLInputElement {
  const found = document.querySelector<HTMLInputElement>(selector);
  if (found === null) throw new Error(`no control ${selector}`);
  return found;
}
function choose(name: string, value: string): void {
  const radio = control(`input[name="${name}"][value="${value}"]`);
  radio.checked = true;
  radio.dispatchEvent(new Event("change", { bubbles: true }));
}
function setSize(value: string): void {
  const select = control("select");
  select.value = value;
  select.dispatchEvent(new Event("change", { bubbles: true }));
}
function reduceMotion(on: boolean): void {
  const box = control('input[name="ui-motion"]');
  box.checked = on;
  box.dispatchEvent(new Event("change", { bubbles: true }));
}
const reset = (): void => control("button[data-reset]").click();
const root = document.documentElement;
const json = (key: string): unknown => JSON.parse(localStorage.getItem(key) ?? "null");

/** A choice the Vue panel saved: its own preset and accent in both schemes. */
function panelChoice(): ThemePanelValue {
  const base = defaultValue(brand);
  const value: ThemePanelValue = {
    mode: "light",
    contrast: "default",
    light: { ...base.light, preset: "mint", accent: "#14532D" },
    dark: { ...base.dark, preset: "matrix" },
  };
  writePanelValue(DEFAULT_THEME_PANEL_KEY, value);
  writePanelPaint(DEFAULT_THEME_PANEL_KEY, value, brand);
  return value;
}

beforeEach(() => {
  moreContrast = false;
  localStorage.clear();
  for (const name of ["data-theme", "data-contrast", "data-font-size", "data-motion", "style"]) root.removeAttribute(name);
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("contrast") && moreContrast, addEventListener: () => undefined }));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

describe("ui-appearance: mode and contrast are one choice with the Vue side", () => {
  it("writes the theme switch key and a panel value the Vue panel reads with the brand schemes intact", () => {
    mount();
    choose("ui-mode", "dark");
    choose("ui-contrast", "strong");
    expect(localStorage.getItem(DEFAULT_THEME_KEY)).toBe("dark");
    expect(readPanelValue(DEFAULT_THEME_PANEL_KEY, brand)).toEqual({ ...defaultValue(brand), mode: "dark", contrast: "strong" });
    expect(root.getAttribute("data-theme")).toBe("dark");
    expect(root.getAttribute("data-contrast")).toBe("strong");
  });

  it("changes only mode and contrast of a saved panel choice and repaints its colours", () => {
    const saved = panelChoice();
    mount();
    const light = root.style.getPropertyValue("--ui-paper");
    expect(light).not.toBe("");
    choose("ui-mode", "dark");
    choose("ui-contrast", "strong");
    expect(readPanelValue(DEFAULT_THEME_PANEL_KEY, brand)).toEqual({ ...saved, mode: "dark", contrast: "strong" });
    expect(json(PAINT)).toMatchObject({ m: "dark", c: "strong" });
    expect(root.style.getPropertyValue("--ui-paper")).not.toBe(light);
    expect(root.getAttribute("data-theme")).toBe("dark");
  });

  it("shows what the Vue panel saved", () => {
    panelChoice();
    moreContrast = true;
    mount();
    expect(control('input[name="ui-mode"][value="light"]').checked).toBe(true);
    expect(control('input[name="ui-contrast"][value="default"]').checked).toBe(true);
    expect(root.getAttribute("data-contrast")).toBe("default");
  });

  it("patches a v1 panel choice where it is, so a new v2 value does not hide it", () => {
    localStorage.setItem("ui.theme-panel.v1", JSON.stringify({ mode: "light", preset: "mint", accent: "#14532D", background: "" }));
    mount();
    choose("ui-contrast", "strong");
    expect(localStorage.getItem(DEFAULT_THEME_PANEL_KEY)).toBeNull();
    expect(readPanelValue(DEFAULT_THEME_PANEL_KEY, brand)?.light).toMatchObject({ preset: "mint", accent: "#14532D" });
    expect(readPanelValue(DEFAULT_THEME_PANEL_KEY, brand)?.contrast).toBe("strong");
  });
});

describe("ui-appearance: font size, reduced motion and reset", () => {
  it("applies and stores them, and drops the key when both are back to the default", () => {
    mount();
    setSize("1.25");
    reduceMotion(true);
    expect(json(APPEARANCE_KEY)).toEqual({ fontSize: 1.25, motion: "reduce" });
    expect(root.hasAttribute("data-font-size")).toBe(true);
    expect(root.style.getPropertyValue("--ui-font-scale")).toBe("1.25");
    expect(root.getAttribute("data-motion")).toBe("reduce");
    setSize("1");
    reduceMotion(false);
    expect(localStorage.getItem(APPEARANCE_KEY)).toBeNull();
    expect(root.hasAttribute("data-font-size")).toBe(false);
    expect(root.hasAttribute("data-motion")).toBe(false);
  });

  it("reset forgets its own settings and keeps the panel's presets and colours", () => {
    const saved = panelChoice();
    mount();
    choose("ui-mode", "dark");
    setSize("1.25");
    reset();
    const after = readPanelValue(DEFAULT_THEME_PANEL_KEY, brand);
    expect(after?.light).toEqual(saved.light);
    expect(after?.dark).toEqual(saved.dark);
    expect(localStorage.getItem(DEFAULT_THEME_KEY)).toBeNull();
    expect(localStorage.getItem(APPEARANCE_KEY)).toBeNull();
    expect(json(PAINT)).not.toHaveProperty("m");
    expect(control('input[name="ui-mode"][value="system"]').checked).toBe(true);
    expect(control("select").value).toBe("1");
  });

  it("reset removes a value that held only its own fields, with its paint cache", () => {
    mount();
    choose("ui-contrast", "strong");
    localStorage.setItem(PAINT, "{}");
    reset();
    expect(localStorage.getItem(DEFAULT_THEME_PANEL_KEY)).toBeNull();
    expect(localStorage.getItem(PAINT)).toBeNull();
    expect(root.getAttribute("data-contrast")).toBe("default");
  });

  it("works for the page when storage is blocked", () => {
    for (const method of ["getItem", "setItem", "removeItem"] as const) {
      vi.spyOn(Storage.prototype, method).mockImplementation(() => {
        throw new Error("blocked");
      });
    }
    mount();
    choose("ui-mode", "dark");
    setSize("1.25");
    expect(root.getAttribute("data-theme")).toBe("dark");
    expect(root.style.getPropertyValue("--ui-font-scale")).toBe("1.25");
  });

  it("carries a choice of a ui-theme-switch on the same page into a saved panel choice", () => {
    panelChoice();
    mount();
    document.body.insertAdjacentHTML("beforeend", `<ui-theme-switch>${radios("ui-theme", ["light", "dark", "system"])}</ui-theme-switch>`);
    choose("ui-theme", "dark");
    expect(json(PAINT)).toMatchObject({ m: "dark" });
    expect(readPanelValue(DEFAULT_THEME_PANEL_KEY, brand)?.mode).toBe("dark");
    expect(control('input[name="ui-mode"][value="dark"]').checked).toBe(true);
    expect(root.getAttribute("data-theme")).toBe("dark");
  });

  it("does not paint a one-scheme cache of an older release over the other scheme", () => {
    const light = { t: "light", c: "default", v: { "--ui-paper": "#EFF8F3" } };
    localStorage.setItem(PAINT, JSON.stringify({ m: "light", c: "default", l: light, d: light, ls: light, ds: light }));
    mount();
    choose("ui-mode", "dark");
    expect(root.getAttribute("data-theme")).toBe("dark");
    expect(root.style.getPropertyValue("--ui-paper")).toBe("");
  });

  it("the example markup passes axe", async () => {
    mount();
    const result = await axe.run(document.body, axeOptions);
    expect(result.violations).toEqual([]);
  });
});

describe("ui-appearance: opt-in file", () => {
  it("stays plain ES2019 with no eval or network, under its written size numbers", () => {
    // Also in entryBudgets.json and docs/static-layer.md.
    expect(appearance.length).toBeLessThan(11_000);
    expect(read("src/static/appearance.css").length).toBeLessThan(1700);
    expect(appearance).not.toMatch(/\beval\(|fetch\(|XMLHttpRequest|\bon\w+=|^\s*(import|export) /m);
  });
});

describe("theme-init.js: first paint of the same settings", () => {
  it("applies contrast, font size and reduced motion without a paint cache, and no theme nobody chose", () => {
    localStorage.setItem(DEFAULT_THEME_PANEL_KEY, JSON.stringify({ contrast: "strong" }));
    localStorage.setItem(APPEARANCE_KEY, JSON.stringify({ fontSize: 1.25, motion: "reduce" }));
    new Function(init)();
    expect(root.getAttribute("data-contrast")).toBe("strong");
    expect(root.hasAttribute("data-theme")).toBe(false);
    expect(root.style.getPropertyValue("--ui-font-scale")).toBe("1.25");
    expect(root.getAttribute("data-motion")).toBe("reduce");
  });
});
