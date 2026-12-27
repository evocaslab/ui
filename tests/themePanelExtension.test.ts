// UiThemePanel in a browser extension: the head script as a file, following the system and other windows without the
// panel, extension storage, and export.
import { readFileSync } from "node:fs";

import { flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_THEME_PANEL_KEY, exportPanelValue, importPanelValue, themePanelDefaultValue, themePanelInitScript, UiThemePanel, watchStoredPanelValue } from "../src";
import type { ExtensionStorageArea, ThemePanelDefaults, ThemePanelValue } from "../src";
import { clearPanelVars, writePanelPaint, writePanelValue } from "../src/theme/themePanelState";
import { cleanup, mountAttached } from "./helpers";

const KEY = "ext.panel";
const defaults: ThemePanelDefaults = { preset: "light", accent: "" };
const root = document.documentElement;
let dark = false;
let listeners: ((event: { matches: boolean }) => void)[] = [];

beforeEach(() => {
  dark = false;
  listeners = [];
  localStorage.clear();
  vi.stubGlobal("matchMedia", () => ({
    get matches() {
      return dark;
    },
    addEventListener: (_: string, fn: (event: { matches: boolean }) => void) => listeners.push(fn),
    removeEventListener: (_: string, fn: (event: { matches: boolean }) => void) => {
      listeners = listeners.filter((entry) => entry !== fn);
    },
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  clearPanelVars(root);
  root.removeAttribute("data-theme");
  root.style.colorScheme = "";
  Object.defineProperty(document, "currentScript", { value: null, configurable: true });
});

const system = (): ThemePanelValue => ({ ...themePanelDefaultValue(defaults), mode: "system" });
const flip = (to: boolean): void => {
  dark = to;
  for (const fn of listeners) fn({ matches: to });
};

function memoryArea(initial: Record<string, unknown> = {}) {
  const data = new Map(Object.entries(initial));
  const changed: ((changes: Record<string, { newValue?: unknown }>) => void)[] = [];
  const area: ExtensionStorageArea = {
    get: (key) => Promise.resolve(data.has(key) ? { [key]: data.get(key) } : {}),
    set: (items) => {
      for (const [key, value] of Object.entries(items)) data.set(key, value);
      return Promise.resolve();
    },
    remove: (key) => {
      data.delete(key);
      return Promise.resolve();
    },
    onChanged: {
      addListener: (fn) => void changed.push(fn),
      removeListener: (fn) => void changed.splice(changed.indexOf(fn), 1),
    },
  };
  return { area, data, changed };
}

describe("theme-panel-init.js (a classic script file, no inline code)", () => {
  const source = readFileSync("src/static/theme-init.js", "utf8");
  const run = (key?: string): void => {
    Object.defineProperty(document, "currentScript", { value: key === undefined ? null : { getAttribute: () => key }, configurable: true });
    new Function(source)();
  };

  it("paints the remembered choice like the inline script, with the key from data-key", () => {
    const value: ThemePanelValue = { ...themePanelDefaultValue(defaults), mode: "dark", dark: { ...themePanelDefaultValue(defaults).dark, accent: "#FFD28A" } };
    writePanelPaint(KEY, value, defaults);
    run(KEY);
    const fromFile = [root.getAttribute("data-theme"), root.style.getPropertyValue("--ui-primary")];
    clearPanelVars(root);
    new Function(themePanelInitScript(KEY))();
    expect(fromFile).toEqual([root.getAttribute("data-theme"), root.style.getPropertyValue("--ui-primary")]);
    expect(fromFile[1]).toBe("#FFD28A");
  });

  it("uses the default key without data-key, follows the system and another window's change", () => {
    writePanelPaint(DEFAULT_THEME_PANEL_KEY, system(), defaults);
    run();
    expect(root.getAttribute("data-theme")).toBe("light");
    flip(true);
    expect(root.getAttribute("data-theme")).toBe("dark");
    writePanelPaint(DEFAULT_THEME_PANEL_KEY, { ...system(), mode: "light" }, defaults);
    window.dispatchEvent(new StorageEvent("storage", { key: `${DEFAULT_THEME_PANEL_KEY}.paint` }));
    expect(root.getAttribute("data-theme")).toBe("light");
  });

  it("holds no inline-script need: it is plain ES2019 with no import", () => {
    expect(source).not.toMatch(/^\s*(import|export)\s/m);
    expect(source).not.toMatch(/=>|\blet\b|\bconst\b/);
  });
});

describe("watchStoredPanelValue", () => {
  it("applies, follows the system in system mode and other windows, and stops", () => {
    writePanelValue(KEY, system());
    const stop = watchStoredPanelValue(KEY, defaults);
    expect(root.getAttribute("data-theme")).toBe("light");
    flip(true);
    expect(root.getAttribute("data-theme")).toBe("dark");
    writePanelValue(KEY, { ...system(), mode: "light" });
    window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
    expect(root.getAttribute("data-theme")).toBe("light");
    stop();
    expect(listeners).toEqual([]);
  });

  it("takes the extension's value at start and when another window changes it", async () => {
    const { area, data, changed } = memoryArea({ [KEY]: { ...system(), mode: "dark" } });
    const stop = watchStoredPanelValue(KEY, defaults, { extensionStorage: area });
    await flushPromises();
    expect(root.getAttribute("data-theme")).toBe("dark");
    data.set(KEY, { ...system(), mode: "light" });
    for (const fn of changed) fn({ [KEY]: {} });
    await flushPromises();
    expect(root.getAttribute("data-theme")).toBe("light");
    stop();
    expect(changed).toEqual([]);
  });

  it("keeps the page's own value when the extension has none yet", async () => {
    writePanelValue(KEY, { ...system(), mode: "dark" });
    const { area } = memoryArea();
    watchStoredPanelValue(KEY, defaults, { extensionStorage: area });
    await flushPromises();
    expect(root.getAttribute("data-theme")).toBe("dark");
    expect(localStorage.getItem(KEY)).not.toBeNull();
  });
});

describe("UiThemePanel with extension storage and export", () => {
  it("stores a change in the extension area and forgets it on Reset", async () => {
    const { area, data } = memoryArea();
    const wrapper = mountAttached(UiThemePanel, { props: { defaults, storageName: KEY, extensionStorage: area } });
    await flushPromises();
    await wrapper.find("input[type=radio][value=dark]").setValue(true);
    await flushPromises();
    expect(data.get(KEY)).toMatchObject({ mode: "dark" });
    await wrapper.findAll("button").find((b) => b.text().startsWith("Reset"))?.trigger("click");
    await flushPromises();
    expect(data.has(KEY)).toBe(false);
  });

  it("opens on the extension's value", async () => {
    const { area } = memoryArea({ [KEY]: { ...system(), mode: "dark" } });
    const wrapper = mountAttached(UiThemePanel, { props: { defaults, storageName: KEY, extensionStorage: area } });
    await flushPromises();
    expect(wrapper.find<HTMLInputElement>("input[type=radio][value=dark]").element.checked).toBe(true);
    expect(root.getAttribute("data-theme")).toBe("dark");
  });

  it("exports the theme as JSON that imports back", async () => {
    // jsdom has no object URLs and Vitest's stand-in cannot read a jsdom 31.3 Blob: stub them, as the other download tests do.
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: vi.fn(() => "blob:theme"), revokeObjectURL: vi.fn() }));
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    const wrapper = mountAttached(UiThemePanel, { props: { defaults, storageName: KEY, exportable: true } });
    await wrapper.findAll("button").find((b) => b.text() === "Export theme")?.trigger("click");
    const json = (wrapper.emitted("export") ?? [])[0]?.[0];
    expect(typeof json).toBe("string");
    const parsed: unknown = JSON.parse(String(json));
    expect(parsed).toMatchObject({ format: "evocaslab-theme", version: 1 });
    expect(importPanelValue(String(json), defaults)).toEqual(themePanelDefaultValue(defaults));
    expect(importPanelValue("not json", defaults)).toBeUndefined();
    expect(importPanelValue('{"format":"other"}', defaults)).toBeUndefined();
    expect(exportPanelValue(themePanelDefaultValue(defaults), defaults)).toContain('"--ui-primary"');
  });

  it("shows no export button by default", () => {
    const wrapper = mountAttached(UiThemePanel, { props: { defaults, storageName: KEY } });
    expect(wrapper.text()).not.toContain("Export theme");
  });
});

describe("UiTabs accent", () => {
  it("takes the theme accent variable before Vuetify's primary", () => {
    const css = readFileSync("src/tabs.css", "utf8");
    expect(css).toContain("--_accent: var(--ui-primary,");
    expect(css).toContain("--_accent-text: var(--ui-primary-text,");
    expect(css).not.toMatch(/(border-bottom-color|border-left-color|^\s*color): rgb\(var\(--v-theme-primary/m);
  });
});
