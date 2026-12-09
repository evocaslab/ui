// UiThemePanel: mode filters presets, a preset switch, custom colour contrast refusal, Reset to the brand default,
// keyboard use, remembering and the texts. The pure rules are in themeColors.test.ts.
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";

import { applyStoredPanelValue, UiThemePanel } from "../src";
import type { ThemePanelDefaults, ThemePanelValue } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

const KEY = "test.theme-panel";
const defaults: ThemePanelDefaults = { preset: "light", accent: "#1D4ED8", allowedPresets: ["light", "mint", "dark", "midnight", "matrix"] };
let dark = false;

beforeEach(() => {
  dark = false;
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("style");
  vi.stubGlobal("matchMedia", () => ({ matches: dark, addEventListener() {}, removeEventListener() {} }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function panel(props: Record<string, unknown> = {}) {
  return mountAttached(UiThemePanel, { props: { defaults, storageName: KEY, ...props } });
}
type Wrapper = ReturnType<typeof panel>;
const radio = (wrapper: Wrapper, legend: string, label: string) => {
  const group = wrapper.findAll("fieldset").find((fieldset) => fieldset.find("legend").text() === legend);
  const option = group?.findAll("label").find((item) => item.text().includes(label));
  if (option === undefined) throw new Error(`no option ${label} in ${legend}`);
  return option.find("input");
};
const names = (wrapper: Wrapper, legend: string) =>
  (wrapper.findAll("fieldset").find((fieldset) => fieldset.find("legend").text() === legend)?.findAll("label") ?? []).map((item) => item.text());
const stored = (): ThemePanelValue | null => JSON.parse(localStorage.getItem(KEY) ?? "null");
const hex = (wrapper: Wrapper, label: string) => wrapper.find(`input[type=text][aria-label^="${label}"]`);
const html = document.documentElement;

describe("UiThemePanel presets and mode", () => {
  it("starts on the brand default and writes it to the page", async () => {
    const wrapper = panel();
    await nextTick();
    expect(radio(wrapper, "Mode", "Light").element.checked).toBe(true);
    expect(radio(wrapper, "Theme presets", "Brand light").element.checked).toBe(true);
    expect(html.getAttribute("data-theme")).toBe("light");
    expect(html.style.getPropertyValue("--ui-primary-text")).toBe("#1D4ED8".toUpperCase());
  });

  it("lists only the allowed presets of the mode, and the mode filters the list", async () => {
    const wrapper = panel();
    expect(names(wrapper, "Theme presets")).toEqual(["Brand light", "Mint"]);
    await radio(wrapper, "Mode", "Dark").setValue(true);
    expect(names(wrapper, "Theme presets")).toEqual(["Brand dark", "Midnight blue", "Matrix green"]);
    expect(radio(wrapper, "Theme presets", "Brand dark").element.checked).toBe(true);
    expect(html.getAttribute("data-theme")).toBe("dark");
  });

  it("switches the preset, remembers it, emits it and keeps the mode", async () => {
    const wrapper = panel();
    await radio(wrapper, "Theme presets", "Mint").setValue(true);
    expect(html.style.getPropertyValue("--ui-paper")).toBe("#EFF8F3");
    expect(stored()?.preset).toBe("mint");
    const emitted = wrapper.emitted("update:modelValue") ?? [];
    expect(emitted.at(-1)?.[0]).toMatchObject({ mode: "light", preset: "mint" });
    expect(radio(wrapper, "Mode", "Light").element.checked).toBe(true);
  });

  it("follows the system in system mode, live", async () => {
    dark = true;
    const wrapper = panel({ modelValue: { mode: "system", preset: "light", accent: "", background: "" } });
    await nextTick();
    expect(html.getAttribute("data-theme")).toBe("dark");
    expect(names(wrapper, "Theme presets")).toContain("Brand dark");
    expect(radio(wrapper, "Mode", "System").element.checked).toBe(true);
  });

  it("restores the remembered choice on a new mount", () => {
    localStorage.setItem(KEY, JSON.stringify({ mode: "dark", preset: "matrix", accent: "", background: "" }));
    const wrapper = panel();
    expect(radio(wrapper, "Theme presets", "Matrix green").element.checked).toBe(true);
  });

  it("applies a stored choice without the panel", () => {
    localStorage.setItem(KEY, JSON.stringify({ mode: "dark", preset: "midnight", accent: "", background: "" }));
    const root = document.createElement("div");
    expect(applyStoredPanelValue(KEY, defaults, { root, prefersDark: false }).preset).toBe("midnight");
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

describe("UiThemePanel accents", () => {
  it("shows every accent with a visible name and picks one for the mode", async () => {
    const wrapper = panel();
    const accents = names(wrapper, "Accent color");
    expect(accents).toEqual(["Preset accent", "Blue", "Green", "Red", "Purple", "Orange", "Teal", "Pink"]);
    await radio(wrapper, "Accent color", "Green").setValue(true);
    expect(stored()?.accent).toBe("#166534");
    await radio(wrapper, "Mode", "Dark").setValue(true);
    await radio(wrapper, "Accent color", "Green").setValue(true);
    expect(stored()?.accent).toBe("#4ADE80");
  });

  it("drops a custom accent that does not read on a new preset", async () => {
    const wrapper = panel({ modelValue: { mode: "light", preset: "light", accent: "#1D4ED8", background: "" } });
    await radio(wrapper, "Mode", "Dark").setValue(true);
    expect(stored()?.accent).toBe("");
  });
});

describe("UiThemePanel custom colours", () => {
  it("applies a custom accent that reads", async () => {
    const wrapper = panel();
    await hex(wrapper, "Custom accent").setValue("#0B5FA5");
    expect(stored()?.accent).toBe("#0B5FA5");
    expect(html.style.getPropertyValue("--ui-primary-text")).toBe("#0B5FA5");
    expect(wrapper.find(".ui-theme-panel__note").text()).toBe("");
  });

  it("refuses a custom accent that fails AA, says why and offers the nearest passing colour", async () => {
    const wrapper = panel();
    await hex(wrapper, "Custom accent").setValue("#FFEE99");
    expect(stored()?.accent).not.toBe("#FFEE99");
    expect(html.style.getPropertyValue("--ui-primary-text")).toBe("#1D4ED8");
    const note = wrapper.find(".ui-theme-panel__note");
    expect(note.attributes("role")).toBe("status");
    expect(note.text()).toContain("#FFEE99 is not used");
    expect(note.text()).toContain("at least 4.5:1");
    expect(hex(wrapper, "Custom accent").attributes("aria-invalid")).toBe("true");
    const use = note.find("button");
    expect(use.exists()).toBe(true);
    await use.trigger("click");
    expect(stored()?.accent).toBe(use.text().replace("Use ", "") || "never");
  });

  it("refuses a custom background the text cannot read on, and takes one that works", async () => {
    const wrapper = panel();
    await hex(wrapper, "Custom background").setValue("#222222");
    expect(stored()?.background ?? "").toBe("");
    expect(wrapper.text()).toContain("the text and accent colors");
    await hex(wrapper, "Custom background").setValue("#FFFFFF");
    expect(stored()?.background).toBe("#FFFFFF");
    expect(html.style.getPropertyValue("--ui-paper")).toBe("#FFFFFF");
  });

  it("says a malformed hex code is not a colour, and clears", async () => {
    const wrapper = panel({ modelValue: { mode: "light", preset: "light", accent: "#0B5FA5", background: "" } });
    await hex(wrapper, "Custom accent").setValue("12");
    expect(wrapper.find(".ui-theme-panel__note").text()).toContain("six hex digits");
    const clear = wrapper.findAll(".ui-theme-panel__custom")[0]?.find("button.ui-theme-panel__button");
    await clear?.trigger("click");
    expect(stored()?.accent).toBe("");
  });
});

describe("UiThemePanel reset", () => {
  it("returns to the brand default, forgets the stored choice and says so", async () => {
    const wrapper = panel();
    await radio(wrapper, "Mode", "Dark").setValue(true);
    await radio(wrapper, "Theme presets", "Matrix green").setValue(true);
    await hex(wrapper, "Custom accent").setValue("#4ADE80");
    expect(stored()?.preset).toBe("matrix");
    const reset = wrapper.find(".ui-theme-panel__head button");
    expect(reset.text()).toBe("Reset to brand default");
    await reset.trigger("click");
    expect(wrapper.emitted("reset")).toHaveLength(1);
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(radio(wrapper, "Mode", "Light").element.checked).toBe(true);
    expect(radio(wrapper, "Theme presets", "Brand light").element.checked).toBe(true);
    expect(html.getAttribute("data-theme")).toBe("light");
    expect(html.style.getPropertyValue("--ui-primary-text")).toBe("#1D4ED8");
    expect((hex(wrapper, "Custom accent").element as HTMLInputElement).value).toBe("#1D4ED8");
  });
});

describe("UiThemePanel keyboard and texts", () => {
  it("is all native controls in a sensible order, none removed from the tab order", () => {
    const wrapper = panel();
    const controls = wrapper.findAll("button, input").map((control) => control.element);
    expect(controls.length).toBeGreaterThan(15);
    for (const control of controls) expect(control.getAttribute("tabindex")).toBeNull();
    expect(wrapper.find(".ui-theme-panel__head button").element).toBe(controls[0]);
    // Radios of one group share a name, so Tab reaches the group once and the arrow keys move inside it.
    const modeNames = new Set(wrapper.findAll("fieldset")[0]?.findAll("input").map((input) => input.attributes("name")));
    expect(modeNames.size).toBe(1);
    expect(wrapper.findAll("fieldset").map((fieldset) => fieldset.find("legend").text())).toEqual(["Mode", "Theme presets", "Accent color"]);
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
    const region = wrapper.find("section");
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
    await hex(wrapper, "Custom accent").setValue("#FFEE99");
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });
});
