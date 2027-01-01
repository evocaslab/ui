// UiThemePanel: per-scheme Light/Dark sections, mode & contrast, custom colour contrast refusal (AA & AAA 7:1),
// preview slot, v1->v2 migration, asyncStorage sync, Reset, keyboard use, remembering and texts.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";

import { applyStoredPanelValue, createThemeSyncStore, themePanelDefaultValue, UiThemePanel } from "../src";
import type { AsyncThemeStorage, ThemePanelDefaults, ThemePanelValue } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

const KEY = "test.theme-panel";
const defaults: ThemePanelDefaults = { preset: "light", accent: "#1D4ED8", allowedPresets: ["light", "mint", "dark", "midnight", "matrix"] };
let dark = false;
let moreContrast = false;

beforeEach(() => {
  dark = false;
  moreContrast = false;
  localStorage.clear();
  sessionStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("data-contrast");
  document.documentElement.removeAttribute("style");
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("prefers-contrast") ? moreContrast : dark,
    addEventListener() {},
    removeEventListener() {},
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function panel(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
  return mountAttached(UiThemePanel, { props: { defaults, storageName: KEY, ...props }, slots });
}
type Wrapper = ReturnType<typeof panel>;

const schemeSection = (wrapper: Wrapper, title: string) => {
  const section = wrapper.findAll("section.ui-theme-panel__scheme").find((item) => item.find("h3").text() === title);
  if (section === undefined) throw new Error(`no scheme section ${title}`);
  return section;
};
const radio = (root: ReturnType<Wrapper["find"]> | Wrapper, legend: string, label: string) => {
  const group = root.findAll("fieldset").find((fieldset) => fieldset.find("legend").text() === legend);
  const option = group?.findAll("label").find((item) => item.text().includes(label));
  if (option === undefined) throw new Error(`no option ${label} in ${legend}`);
  return option.find("input");
};
const names = (root: ReturnType<Wrapper["find"]> | Wrapper, legend: string) =>
  (root.findAll("fieldset").find((fieldset) => fieldset.find("legend").text() === legend)?.findAll("label") ?? []).map((item) => item.text());
const stored = (): ThemePanelValue | null => JSON.parse(localStorage.getItem(KEY) ?? "null");
const hex = (root: ReturnType<Wrapper["find"]> | Wrapper, label: string) => root.find(`input[type=text][aria-label^="${label}"]`);
const html = document.documentElement;

describe("UiThemePanel presets, mode and contrast", () => {
  it("starts on the brand default and writes it to the page", async () => {
    const wrapper = panel();
    await nextTick();
    expect(radio(wrapper, "Mode", "Light").element.checked).toBe(true);
    expect(radio(wrapper, "Contrast", "System").element.checked).toBe(true);
    expect(radio(schemeSection(wrapper, "Light theme"), "Theme presets", "Brand light").element.checked).toBe(true);
    expect(radio(schemeSection(wrapper, "Dark theme"), "Theme presets", "Brand dark").element.checked).toBe(true);
    expect(html.getAttribute("data-theme")).toBe("light");
    expect(html.getAttribute("data-contrast")).toBe("default");
    expect(html.style.getPropertyValue("--ui-primary-text")).toBe("#1D4ED8");
  });

  it("exposes separate Light and Dark theme sections without overwriting the other scheme", async () => {
    const wrapper = panel();
    const light = schemeSection(wrapper, "Light theme");
    const darkSec = schemeSection(wrapper, "Dark theme");
    expect(names(light, "Theme presets")).toEqual(["Brand light", "Mint"]);
    expect(names(darkSec, "Theme presets")).toEqual(["Brand dark", "Midnight blue", "Matrix green"]);

    await radio(light, "Theme presets", "Mint").setValue(true);
    await radio(darkSec, "Theme presets", "Matrix green").setValue(true);
    expect(stored()?.light.preset).toBe("mint");
    expect(stored()?.dark.preset).toBe("matrix");

    await radio(wrapper, "Mode", "Dark").setValue(true);
    expect(html.getAttribute("data-theme")).toBe("dark");
    expect(html.style.getPropertyValue("--ui-paper")).toBe("#050B07");
    expect(stored()?.light.preset).toBe("mint");
  });

  it("follows the system in system mode and respects prefers-contrast: more", async () => {
    dark = true;
    moreContrast = true;
    const base = themePanelDefaultValue(defaults);
    panel({ modelValue: { ...base, mode: "system", contrast: "system" } });
    await nextTick();
    expect(html.getAttribute("data-theme")).toBe("dark");
    expect(html.getAttribute("data-contrast")).toBe("strong");
  });

  it("migrates stored v1 values cleanly on mount", () => {
    localStorage.setItem(KEY, JSON.stringify({ mode: "dark", preset: "matrix", accent: "#4ADE80", background: "" }));
    const wrapper = panel();
    expect(radio(wrapper, "Mode", "Dark").element.checked).toBe(true);
    expect(radio(schemeSection(wrapper, "Dark theme"), "Theme presets", "Matrix green").element.checked).toBe(true);
    expect(html.getAttribute("data-theme")).toBe("dark");
  });

  it("applies a stored choice without the panel", () => {
    const base = themePanelDefaultValue(defaults);
    localStorage.setItem(KEY, JSON.stringify({ ...base, mode: "dark", dark: { ...base.dark, preset: "midnight" } }));
    const root = document.createElement("div");
    expect(applyStoredPanelValue(KEY, defaults, { root, prefersDark: false }).dark.preset).toBe("midnight");
    expect(root.style.getPropertyValue("--ui-paper")).toBe("#0B1426");
  });

  it("leaves the page alone with apply off and paints a given root instead", async () => {
    const root = document.createElement("div");
    panel({ apply: false });
    await nextTick();
    expect(html.getAttribute("data-theme")).toBeNull();
    panel({ root });
    await nextTick();
    expect(root.getAttribute("data-theme")).toBe("light");
  });
});

describe("UiThemePanel accents and custom colours", () => {
  it("picks per-scheme accent swatches", async () => {
    const wrapper = panel();
    const light = schemeSection(wrapper, "Light theme");
    const darkSec = schemeSection(wrapper, "Dark theme");
    expect(names(light, "Accent color")).toEqual(["Preset accent", "Blue", "Green", "Red", "Purple", "Orange", "Teal", "Pink"]);
    await radio(light, "Accent color", "Green").setValue(true);
    await radio(darkSec, "Accent color", "Green").setValue(true);
    expect(stored()?.light.accent).toBe("#166534");
    expect(stored()?.dark.accent).toBe("#4ADE80");
  });

  it("applies custom accent, background and foreground that read at AA", async () => {
    const wrapper = panel();
    const light = schemeSection(wrapper, "Light theme");
    await hex(light, "Custom accent").setValue("#0B5FA5");
    await hex(light, "Custom background").setValue("#FFFFFF");
    await hex(light, "Custom foreground").setValue("#111111");
    expect(stored()?.light.accent).toBe("#0B5FA5");
    expect(stored()?.light.background).toBe("#FFFFFF");
    expect(stored()?.light.foreground).toBe("#111111");
    expect(html.style.getPropertyValue("--ui-ink")).toBe("#111111");
  });

  it("enforces 7:1 contrast guard in strong contrast mode", async () => {
    const wrapper = panel();
    await radio(wrapper, "Contrast", "Strong").setValue(true);
    const light = schemeSection(wrapper, "Light theme");
    // #767676 passes AA (4.54:1) on #F6F7FB/#FFFFFF, but fails AAA (7:1).
    await hex(light, "Custom foreground").setValue("#767676");
    expect(stored()?.light.foreground ?? "").toBe("");
    const note = light.findAll(".ui-theme-panel__note")[2];
    expect(note?.text()).toContain("at least 7:1");
  });

  it("refuses a custom accent that fails AA, says why and offers the nearest passing colour", async () => {
    const wrapper = panel();
    const light = schemeSection(wrapper, "Light theme");
    await hex(light, "Custom accent").setValue("#FFEE99");
    expect(stored()?.light.accent).not.toBe("#FFEE99");
    expect(html.style.getPropertyValue("--ui-primary-text")).toBe("#1D4ED8");
    const note = light.find(".ui-theme-panel__note");
    expect(note.attributes("role")).toBe("status");
    expect(note.text()).toContain("#FFEE99 is not used");
    expect(note.text()).toContain("at least 4.5:1");
    expect(hex(light, "Custom accent").attributes("aria-invalid")).toBe("true");
    const use = note.find("button");
    expect(use.exists()).toBe(true);
    await use.trigger("click");
    expect(stored()?.light.accent).toBe(use.text().replace("Use ", "") || "never");
  });

  it("refuses a custom background the text cannot read on, and takes one that works", async () => {
    const wrapper = panel();
    const light = schemeSection(wrapper, "Light theme");
    await hex(light, "Custom background").setValue("#222222");
    expect(stored()?.light.background ?? "").toBe("");
    expect(light.text()).toContain("the text and accent colors");
    await hex(light, "Custom background").setValue("#FFFFFF");
    expect(stored()?.light.background).toBe("#FFFFFF");
    expect(html.style.getPropertyValue("--ui-paper")).toBe("#FFFFFF");
  });

  it("says a malformed hex code is not a colour, and clears", async () => {
    const base = themePanelDefaultValue(defaults);
    const wrapper = panel({ modelValue: { ...base, light: { ...base.light, accent: "#0B5FA5" } } });
    const light = schemeSection(wrapper, "Light theme");
    await hex(light, "Custom accent").setValue("12");
    expect(light.find(".ui-theme-panel__note").text()).toContain("six hex digits");
    const clear = light.findAll(".ui-theme-panel__custom")[0]?.find("button.ui-theme-panel__button");
    await clear?.trigger("click");
    expect(stored()?.light.accent).toBe("");
  });
});

describe("UiThemePanel preview slot and asyncStorage", () => {
  it("renders a custom preview slot without bundling a highlighter", () => {
    const wrapper = panel({}, { preview: "<pre class=\"custom-code-preview\">const x = 1;</pre>" });
    expect(wrapper.find(".custom-code-preview").text()).toBe("const x = 1;");
    expect(wrapper.find(".ui-theme-panel__sample").exists()).toBe(false);
  });

  it("reconciles with asyncStorage on mount and writes changes to it", async () => {
    const base = themePanelDefaultValue(defaults);
    const remote = { ...base, mode: "dark" as const, dark: { ...base.dark, preset: "matrix" } };
    const asyncStore = new Map<string, string>([[KEY, JSON.stringify(remote)]]);
    const setItem = vi.fn(async (key: string, value: string) => {
      asyncStore.set(key, value);
    });
    const asyncStorage: AsyncThemeStorage = {
      getItem: async (key) => asyncStore.get(key) ?? null,
      setItem,
    };
    const wrapper = panel({ asyncStorage });
    await nextTick();
    await Promise.resolve();
    await nextTick();
    expect(radio(wrapper, "Mode", "Dark").element.checked).toBe(true);
    expect(html.getAttribute("data-theme")).toBe("dark");
    await radio(wrapper, "Contrast", "Strong").setValue(true);
    expect(setItem).toHaveBeenCalled();
  });
});

describe("UiThemePanel reset", () => {
  it("returns to the brand default, forgets the stored choice and emits reset", async () => {
    const wrapper = panel();
    await radio(wrapper, "Mode", "Dark").setValue(true);
    await radio(schemeSection(wrapper, "Dark theme"), "Theme presets", "Matrix green").setValue(true);
    await hex(schemeSection(wrapper, "Dark theme"), "Custom accent").setValue("#4ADE80");
    expect(stored()?.dark.preset).toBe("matrix");
    const reset = wrapper.find(".ui-theme-panel__head button");
    expect(reset.text()).toBe("Reset to brand default");
    await reset.trigger("click");
    expect(wrapper.emitted("reset")).toHaveLength(1);
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(radio(wrapper, "Mode", "Light").element.checked).toBe(true);
    expect(radio(schemeSection(wrapper, "Light theme"), "Theme presets", "Brand light").element.checked).toBe(true);
    expect(html.getAttribute("data-theme")).toBe("light");
    expect(html.style.getPropertyValue("--ui-primary-text")).toBe("#1D4ED8");
  });
});

describe("UiThemePanel compact", () => {
  const compact = (props: Record<string, unknown> = {}) => panel({ compact: true, ...props });
  const triggers = (wrapper: Wrapper) => wrapper.findAll(".ui-theme-panel__fold > .ui-collapsible__head > button");
  const words = (wrapper: Wrapper) => triggers(wrapper).map((button) => button.text().replace(/\s+/g, " "));

  it("keeps mode and contrast in view and closes the rest, each closed row naming its current choice", () => {
    const wrapper = compact();
    const open = wrapper.findAll("fieldset").filter((fieldset) => fieldset.element.closest("[inert]") === null);
    expect(open.map((fieldset) => fieldset.find("legend").text())).toEqual(["Mode", "Contrast"]);
    expect(words(wrapper)).toEqual(["Light theme Brand light, Blue", "Custom colors None", "Dark theme Brand dark", "Custom colors None", "Preview Light theme"]);
    for (const trigger of triggers(wrapper)) expect(trigger.attributes("aria-expanded")).toBe("false");
  });

  it("names a chosen accent and custom colours in the closed rows", async () => {
    const wrapper = compact();
    await radio(wrapper, "Accent color", "Green").setValue(true);
    expect(words(wrapper).slice(0, 2)).toEqual(["Light theme Brand light, Green", "Custom colors None"]);
    await hex(wrapper, "Custom accent").setValue("#0B5FA5");
    await hex(wrapper, "Custom background").setValue("#FFFFFF");
    expect(words(wrapper).slice(0, 2)).toEqual(["Light theme Brand light, Custom colors", "Custom colors #0B5FA5, #FFFFFF"]);
  });

  it("puts the scheme in use first and keeps an open section open when the order changes", async () => {
    const wrapper = compact();
    await triggers(wrapper)[0]?.trigger("click");
    await radio(wrapper, "Mode", "Dark").setValue(true);
    expect(words(wrapper)[0]).toBe("Dark theme Brand dark");
    expect(words(wrapper)[4]).toBe("Preview Dark theme");
    expect(triggers(wrapper).map((trigger) => trigger.attributes("aria-expanded"))).toEqual(["false", "false", "true", "false", "false"]);
  });

  it("has no axe violations, closed and open", async () => {
    const wrapper = compact();
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
    for (const trigger of triggers(wrapper)) await trigger.trigger("click");
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });
});

describe("UiThemePanel collapsible", () => {
  const collapsible = (props: Record<string, unknown> = {}) => panel({ compact: true, collapsible: true, ...props });
  const row = (wrapper: Wrapper) => wrapper.find("h2 > button");
  const said = (wrapper: Wrapper) => row(wrapper).text().replace(/\s+/g, " ");

  it("is one closed row in the named region that says the mode and the preset in use", async () => {
    dark = true;
    const wrapper = collapsible({ defaults: { ...defaults, mode: "system" } });
    expect(said(wrapper)).toBe("Theme and colors System, Brand dark");
    expect(row(wrapper).attributes("aria-expanded")).toBe("false");
    expect(wrapper.find("section.ui-theme-panel").attributes("aria-label")).toBe("Theme and colors");
    for (const control of wrapper.findAll("button, input").slice(1)) expect(control.element.closest("[inert]")).not.toBeNull();
    await radio(wrapper, "Mode", "Light").setValue(true);
    expect(said(wrapper)).toBe("Theme and colors Light, Brand light");
  });

  it("starts with the mode and the contrast once open, and stays as it was left in this tab", async () => {
    const wrapper = collapsible();
    await row(wrapper).trigger("click");
    const open = wrapper.findAll("fieldset").filter((fieldset) => fieldset.element.closest("[inert]") === null);
    expect(open.map((fieldset) => fieldset.find("legend").text())).toEqual(["Mode", "Contrast"]);
    wrapper.unmount();
    const again = collapsible();
    expect(row(again).attributes("aria-expanded")).toBe("true");
    await row(again).trigger("click");
    again.unmount();
    expect(row(collapsible()).attributes("aria-expanded")).toBe("false");
  });

  it("shows Reset last and only while something differs, and hands its focus to the mode", async () => {
    const wrapper = collapsible();
    const reset = () => wrapper.findAll("button").find((button) => button.text() === "Reset to brand default");
    await row(wrapper).trigger("click");
    expect(reset()).toBeUndefined();
    await radio(wrapper, "Contrast", "Strong").setValue(true);
    expect(wrapper.findAll("button").at(-1)?.element).toBe(reset()?.element);
    await reset()?.trigger("click");
    await nextTick();
    expect(reset()).toBeUndefined();
    expect(document.activeElement).toBe(radio(wrapper, "Mode", "Light").element);
    // A choice the app keeps beside the panel counts too.
    expect(collapsible({ changed: true }).find(".ui-theme-panel__actions").text()).toBe("Reset to brand default");
  });

  it("has no axe violations, closed and open", async () => {
    const wrapper = collapsible();
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
    await row(wrapper).trigger("click");
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });
});

describe("UiThemePanel ground", () => {
  it("sits on its container's ground and takes one of its own only from --ui-theme-panel-bg", () => {
    const css = readFileSync(resolve(process.cwd(), "src/theme/themePanel.css"), "utf8");
    expect(css).toContain("--_bg: var(--ui-theme-panel-bg, transparent);");
    expect(css).toContain("--_fg: var(--ui-panel-fg, currentColor);");
  });
});

describe("UiThemePanel keyboard, texts and a11y", () => {
  it("is all native controls in a sensible order, none removed from the tab order", () => {
    const wrapper = panel();
    const controls = wrapper.findAll("button, input").map((control) => control.element);
    expect(controls.length).toBeGreaterThan(25);
    for (const control of controls) expect(control.getAttribute("tabindex")).toBeNull();
    expect(wrapper.find(".ui-theme-panel__head button").element).toBe(controls[0]);
    const modeNames = new Set(wrapper.findAll("fieldset")[0]?.findAll("input").map((input) => input.attributes("name")));
    expect(modeNames.size).toBe(1);
    expect(wrapper.findAll("fieldset").map((fieldset) => fieldset.find("legend").text())).toEqual([
      "Mode",
      "Contrast",
      "Theme presets",
      "Accent color",
      "Theme presets",
      "Accent color",
    ]);
  });

  it("every swatch and preset has a visible name next to its colour", () => {
    const wrapper = panel();
    for (const label of wrapper.findAll("fieldset label")) {
      expect(label.find(".ui-theme-panel__name").text().length).toBeGreaterThan(0);
      expect(label.find("svg").attributes("aria-hidden")).toBe("true");
    }
  });

  it("is the focused, named region with a heading", () => {
    const wrapper = panel();
    const region = wrapper.find("section.ui-theme-panel");
    expect(region.attributes("aria-labelledby")).toBe(wrapper.find("h2").attributes("id"));
    expect(wrapper.find("h2").text()).toBe("Theme and colors");
  });

  it("speaks Ukrainian and Russian from the locale, and takes single overrides", () => {
    expect(panel({ locale: "uk" }).find("h2").text()).toBe("Тема і кольори");
    expect(panel({ locale: "ru" }).find("h2").text()).toBe("Тема и цвета");
    expect(panel({ text: { title: "Look" } }).find("h2").text()).toBe("Look");
  });

  it("has no axe violations, in the plain state and with a refusal showing", async () => {
    const wrapper = panel();
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
    await hex(schemeSection(wrapper, "Light theme"), "Custom accent").setValue("#FFEE99");
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });
});

describe("an asyncStorage that fails", () => {
  it.each([
    ["rejects", async (): Promise<string | null> => Promise.reject(new Error("no storage"))],
    ["returns bad JSON", async (): Promise<string | null> => Promise.resolve("{bad")],
  ])("keeps the locally stored theme when getItem %s", async (_name, getItem) => {
    const base = themePanelDefaultValue(defaults);
    const local: ThemePanelValue = { ...base, mode: "dark" };
    localStorage.setItem(KEY, JSON.stringify(local));
    const store = createThemeSyncStore({ asyncStorage: { getItem, setItem: async () => Promise.resolve() } });
    await expect(store.reconcile(KEY, defaults)).resolves.toMatchObject({ mode: "dark" });
    const wrapper = panel({ asyncStorage: { getItem, setItem: async () => Promise.resolve() } });
    await flushPromises();
    expect(radio(wrapper, "Mode", "Dark").element.checked).toBe(true);
    expect(stored()?.mode).toBe("dark");
  });
});
