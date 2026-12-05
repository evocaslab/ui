import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick, ref } from "vue";

import { applyThemeTokens, contrastRatio, nearestPassing, resolveThemeTokens, themeTokenVars, UiThemePanel } from "../src";
import type { ThemePanelValue, ThemePreset } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

const presets: ThemePreset[] = [
  { id: "light", name: "Light", scheme: "light", tokens: { background: "#FFFFFF", surface: "#F4F4F4", text: "#111111", accent: "#0F4C81", border: "#555555" } },
  { id: "mint", name: "Mint", scheme: "light", tokens: { background: "#F0F8F4", surface: "#FFFFFF", text: "#13261D", accent: "#0F6B4A", border: "#5B7A6C" } },
  { id: "dark", name: "Dark", scheme: "dark", tokens: { background: "#111219", surface: "#1B1D28", text: "#ECEEF5", accent: "#FFB43A", border: "#8E93A8" } },
];
const accents = [
  { name: "Blue", color: "#0F4C81" },
  { name: "Red", color: "#B3261E" },
];

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const logs = new WeakMap<object, { values: ThemePanelValue[]; resets: number }>();

function mountPanel(value: ThemePanelValue = { mode: "light", preset: "light", accent: "#0F4C81" }, extra: Record<string, unknown> = {}) {
  const log = { values: [] as ThemePanelValue[], resets: 0 };
  const host = defineComponent({
    setup() {
      const model = ref<ThemePanelValue>(value);
      return () =>
        h(UiThemePanel, {
          modelValue: model.value,
          presets,
          accents,
          defaultPreset: "light",
          defaultAccent: "#0F4C81",
          defaultMode: "light",
          ...extra,
          "onUpdate:modelValue": (next: ThemePanelValue) => {
            model.value = next;
            log.values.push(next);
          },
          onReset: () => {
            log.resets += 1;
          },
        });
    },
  });
  const w = mountAttached(host);
  logs.set(w, log);
  return w;
}
const last = (w: ReturnType<typeof mountPanel>): ThemePanelValue | undefined => logs.get(w)?.values.at(-1);
const presetIds = (w: ReturnType<typeof mountPanel>): string[] => w.findAll(".ui-tp__input").map((i) => i.attributes("value") ?? "");

describe("UiThemePanel", () => {
  it("has no axe violations, with and without a refusal", async () => {
    const w = mountPanel();
    expect((await axe.run(w.element, axeOptions)).violations).toEqual([]);
    await w.findAll("input[maxlength='7']")[0]?.setValue("#FFFF00");
    await nextTick();
    expect(w.find(".ui-tp__issue").exists()).toBe(true);
    expect((await axe.run(w.element, axeOptions)).violations).toEqual([]);
  });

  it("lists only the presets of the mode's scheme and keeps the choice valid when the mode changes", async () => {
    const w = mountPanel();
    expect(presetIds(w)).toEqual(["light", "mint"]);
    await w.find(".ui-theme-switch input[value='dark']").setValue(true);
    expect(last(w)).toMatchObject({ mode: "dark", preset: "dark" });
    expect(presetIds(w)).toEqual(["dark"]);
  });

  it("switches the preset with the keyboard-native radios and honours allowedPresets", async () => {
    const w = mountPanel();
    await w.findAll(".ui-tp__input")[1]?.setValue(true);
    expect(last(w)?.preset).toBe("mint");
    const only = mountPanel({ mode: "light", preset: "light" }, { allowedPresets: ["light"] });
    expect(presetIds(only)).toEqual(["light"]);
  });

  it("makes the accent swatches named, pressed and reachable buttons that set the accent", async () => {
    const w = mountPanel({ mode: "light", preset: "light" });
    const red = w.find("button[aria-label='Colour Red']");
    expect(red.exists()).toBe(true);
    expect(red.attributes("type")).toBe("button");
    await red.trigger("click");
    expect(last(w)?.accent).toBe("#B3261E");
    expect(w.find("button[aria-label='Colour Red']").attributes("aria-pressed")).toBe("true");
  });

  it("refuses a custom accent below AA, offers the nearest passing colour and applies it on request", async () => {
    const w = mountPanel();
    await w.findAll("input[maxlength='7']")[0]?.setValue("#FFFF00");
    const issue = w.find(".ui-tp__issue");
    expect(issue.attributes("role")).toBe("alert");
    expect(issue.text()).toContain("#FFFF00 is refused");
    expect(last(w)).toBeUndefined();
    const use = w.find(".ui-tp__use");
    const nearest = use.text().replace("Use ", "");
    expect(contrastRatio(nearest, "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
    await use.trigger("click");
    await nextTick();
    expect(last(w)?.accent).toBe(nearest);
    expect(w.find(".ui-tp__issue").exists()).toBe(false);
  });

  it("refuses a custom background that breaks the text contrast, and accepts a passing one", async () => {
    const w = mountPanel();
    const field = w.findAll("input[maxlength='7']")[1];
    await field?.setValue("#222222");
    expect(w.find(".ui-tp__issue").exists()).toBe(true);
    expect(last(w)).toBeUndefined();
    await field?.setValue("#FAFAFA");
    expect(w.find(".ui-tp__issue").exists()).toBe(false);
    expect(last(w)?.background).toBe("#FAFAFA");
  });

  it("resets to the brand default and emits reset", async () => {
    const w = mountPanel({ mode: "dark", preset: "dark", accent: "#B3261E", background: "#101010" });
    const reset = w.find(".ui-tp__reset");
    expect(reset.attributes("disabled")).toBeUndefined();
    await reset.trigger("click");
    expect(last(w)).toEqual({ mode: "light", preset: "light", accent: "#0F4C81" });
    expect(logs.get(w)?.resets).toBe(1);
    expect(w.find(".ui-tp__reset").attributes("disabled")).toBeDefined();
  });

  it("shows a live preview of the chosen tokens and the accent ratio", async () => {
    const w = mountPanel();
    const style = w.find("[data-testid='preview']").attributes("style") ?? "";
    expect(style).toContain("--tp-bg: #FFFFFF");
    await w.findAll(".ui-tp__input")[1]?.setValue(true);
    expect(w.find("[data-testid='preview']").attributes("style")).toContain("--tp-bg: #F0F8F4");
    expect(w.find(".ui-tp__ratio").text()).toMatch(/^Accent on background: \d+\.\d:1 \(AA\)\.$/u);
  });
});

describe("theme token helpers", () => {
  it("ignores a stored custom colour that fails AA", () => {
    const tokens = resolveThemeTokens({ mode: "light", preset: "light", accent: "#FFFF00", background: "#000000" }, presets);
    expect(tokens).toMatchObject({ background: "#FFFFFF", accent: "#0F4C81" });
  });

  it("finds the nearest passing colour and sets the variables on a root", () => {
    expect(nearestPassing("#FFFF00", (c) => contrastRatio(c, "#FFFFFF") >= 4.5)).toBeDefined();
    expect(nearestPassing("#0F4C81", () => false)).toBeUndefined();
    const root = document.createElement("div");
    applyThemeTokens({ mode: "dark", preset: "dark" }, presets, root);
    expect(root.style.getPropertyValue("--color-paper")).toBe("#111219");
    expect(root.getAttribute("data-theme-preset")).toBe("dark");
    expect(themeTokenVars({ background: "#FFFFFF", surface: "#FFFFFF", text: "#111111", accent: "#0F4C81", border: "#555555" })["--color-on-primary"]).toBe("#FFFFFF");
  });
});
