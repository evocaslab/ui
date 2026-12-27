// The first-paint scripts of UiThemePanel (inline `themePanelInitScript` and CSP-safe `src/static/theme-init.js`)
// and `createThemeSyncStore` (localStorage sync cache + async storage + cross-window sync).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { clearPanelVars, defaultValue, panelPaintKey, writePanelPaint, writePanelValue } from "../src/theme/themePanelState";
import type { ThemePanelDefaults } from "../src/theme/themePanelState";
import { createThemeSyncStore, DEFAULT_THEME_KEY, DEFAULT_THEME_PANEL_KEY, themePanelInitScript } from "../src/index";
import type { AsyncThemeStorage } from "../src/index";

const brand: ThemePanelDefaults = { preset: "light", accent: "" };
const KEY = "t.panel";
let dark = false;
let moreContrast = false;

function runInline(key?: string): void {
  new Function(themePanelInitScript(key))();
}

const staticInitSource = readFileSync(resolve(process.cwd(), "src/static/theme-init.js"), "utf8");

function runStaticInit(key?: string): void {
  const script = key === undefined ? null : { getAttribute: (name: string) => (name === "data-theme-key" ? key : null) };
  if (script !== null) {
    Object.defineProperty(document, "currentScript", { configurable: true, value: script });
  }
  try {
    new Function(staticInitSource)();
  } finally {
    if (script !== null) {
      Object.defineProperty(document, "currentScript", { configurable: true, value: null });
    }
  }
}

beforeEach(() => {
  dark = false;
  moreContrast = false;
  localStorage.clear();
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("prefers-contrast") ? moreContrast : dark,
  }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  clearPanelVars(document.documentElement);
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.style.colorScheme = "";
});

describe("themePanelInitScript", () => {
  it("paints the remembered preset, accent and contrast before the app starts", () => {
    const base = defaultValue(brand);
    const value = {
      ...base,
      mode: "dark" as const,
      contrast: "strong" as const,
      dark: { ...base.dark, preset: "dark", accent: "#FFD28A" },
    };
    writePanelValue(KEY, value);
    writePanelPaint(KEY, value, brand);
    runInline(KEY);
    const root = document.documentElement;
    expect(root.getAttribute("data-theme")).toBe("dark");
    expect(root.getAttribute("data-contrast")).toBe("strong");
    expect(root.style.colorScheme).toBe("dark");
    expect(root.style.getPropertyValue("--ui-paper")).toBe("#111219");
    expect(root.style.getPropertyValue("--ui-primary")).toBe("#FFD28A");
  });

  it("follows the OS in system mode and system contrast", () => {
    const value = { ...defaultValue(brand), mode: "system" as const, contrast: "system" as const };
    writePanelPaint(KEY, value, brand);
    runInline(KEY);
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    expect(document.documentElement.getAttribute("data-contrast")).toBe("default");
    dark = true;
    moreContrast = true;
    runInline(KEY);
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(document.documentElement.getAttribute("data-contrast")).toBe("strong");
  });

  it("changes nothing when nothing is stored, after Reset, or when the cache is broken", () => {
    runInline(KEY);
    expect(document.documentElement.hasAttribute("data-theme")).toBe(false);
    writePanelPaint(KEY, defaultValue(brand), brand);
    writePanelValue(KEY, undefined);
    expect(localStorage.getItem(panelPaintKey(KEY))).toBeNull();
    localStorage.setItem(panelPaintKey(KEY), "{not json");
    expect(() => runInline(KEY)).not.toThrow();
    expect(document.documentElement.hasAttribute("data-theme")).toBe(false);
  });

  it("escapes the key into the script", () => {
    const script = themePanelInitScript('a"</script><b');
    expect(script).not.toContain("</script>");
    expect(() => new Function(script)()).not.toThrow();
  });
});

describe("CSP-safe static/theme-init.js", () => {
  it("stays plain ES2019 without import/export/const/let/arrow", () => {
    expect(staticInitSource).not.toMatch(/\b(import|export|const|let)\b|=>/);
  });

  it("paints synchronously from localStorage cache using default or data-theme-key", () => {
    const base = defaultValue(brand);
    const value = { ...base, mode: "system" as const, dark: { ...base.dark, preset: "matrix" } };
    writePanelPaint(DEFAULT_THEME_PANEL_KEY, value, brand);
    dark = true;
    runStaticInit();
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(document.documentElement.style.getPropertyValue("--ui-paper")).toBe("#050B07");

    clearPanelVars(document.documentElement);
    writePanelPaint("ext.panel", { ...base, mode: "light", contrast: "strong", light: { ...base.light, preset: "mint" } }, brand);
    runStaticInit("ext.panel");
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    expect(document.documentElement.getAttribute("data-contrast")).toBe("strong");
    expect(document.documentElement.style.getPropertyValue("--ui-paper")).toBe("#EFF8F3");
  });

  it("falls back to ui.theme.v1 when no panel paint cache exists", () => {
    localStorage.setItem(DEFAULT_THEME_KEY, "dark");
    moreContrast = true;
    runStaticInit();
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(document.documentElement.getAttribute("data-contrast")).toBe("strong");
  });
});

describe("createThemeSyncStore", () => {
  it("syncs localStorage cache with asyncStorage and cross-window events", async () => {
    const remote = new Map<string, string>();
    let onChanged: ((key: string, value: string | null) => void) | undefined;
    const asyncStorage: AsyncThemeStorage = {
      getItem: async (key) => remote.get(key) ?? null,
      setItem: async (key, value) => {
        remote.set(key, value);
      },
      removeItem: async (key) => {
        remote.delete(key);
      },
      subscribe: (listener) => {
        onChanged = listener;
        return () => {
          onChanged = undefined;
        };
      },
    };

    const store = createThemeSyncStore({ asyncStorage });
    const base = defaultValue(brand);
    const updated = { ...base, mode: "dark" as const, dark: { ...base.dark, preset: "midnight" } };
    remote.set(KEY, JSON.stringify(updated));

    const updates: string[] = [];
    const unsub = store.subscribe(KEY, brand, (next) => updates.push(next.dark.preset));

    // Reconcile pulls async storage into localStorage + paint cache
    await store.reconcile(KEY, brand, (next) => updates.push(next.dark.preset));
    expect(store.readSync(KEY, brand)?.dark.preset).toBe("midnight");
    expect(localStorage.getItem(panelPaintKey(KEY))).toBeTruthy();

    // Cross-window change via chrome.storage.onChanged style subscriber
    onChanged?.(KEY, JSON.stringify({ ...base, mode: "dark", dark: { ...base.dark, preset: "matrix" } }));
    expect(store.readSync(KEY, brand)?.dark.preset).toBe("matrix");

    // Cross-window change via window storage event
    window.dispatchEvent(new StorageEvent("storage", { key: KEY, newValue: JSON.stringify({ ...base, dark: { ...base.dark, preset: "crimson" } }) }));
    expect(updates).toEqual(["midnight", "matrix", "crimson"]);

    unsub();
  });
});
