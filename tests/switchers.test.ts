// The compact menu variant of UiThemeSwitch and UiLanguageSwitch (APG menu button pattern) and the stylesheet rules.
import axe from "axe-core";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick, ref } from "vue";

import { shortLocaleName, UiLanguageSwitch, UiThemeSwitch, useLocale, useTheme } from "../src";
import type { ThemePreference } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

const locales = [
  { code: "en", label: "English" },
  { code: "uk", label: "Українська", short: "Укр" },
  { code: "de", label: "Deutsch" },
];

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("lang");
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

type Wrapper = ReturnType<typeof mountAttached>;
const button = (wrapper: Wrapper) => wrapper.find("button.ui-choice__button");
const items = (wrapper: Wrapper) => wrapper.findAll("[role=menuitemradio]");
const key = (target: { trigger: (event: string, init?: object) => Promise<void> }, name: string) => target.trigger("keydown", { key: name });
const focused = (wrapper: Wrapper) => items(wrapper).findIndex((item) => item.element === document.activeElement);

function theme(preference: ThemePreference = "system"): Wrapper {
  return mountAttached(UiThemeSwitch, { props: { modelValue: preference } });
}

describe("UiThemeSwitch menu (the default)", () => {
  it("is one icon button named for the current mode, with a tooltip", async () => {
    const wrapper = theme("system");
    const btn = button(wrapper);
    expect(btn.attributes("aria-label")).toBe("Theme: System");
    expect(btn.attributes("title")).toBe("Theme: System");
    expect(btn.attributes("aria-haspopup")).toBe("menu");
    expect(btn.attributes("aria-expanded")).toBe("false");
    expect(wrapper.find("input").exists()).toBe(false);
    const icon = (mode: ThemePreference) => mountAttached(UiThemeSwitch, { props: { modelValue: mode } }).find("button path").attributes("d");
    expect(new Set([icon("light"), icon("dark"), icon("system")]).size).toBe(3);
  });

  it("opens a menu of menuitemradio items with aria-checked, an icon and a check on the current one", async () => {
    const wrapper = theme("dark");
    await button(wrapper).trigger("click");
    expect(wrapper.find("[role=menu]").attributes("aria-label")).toBe("Theme");
    expect(button(wrapper).attributes("aria-expanded")).toBe("true");
    expect(items(wrapper).map((item) => item.text())).toEqual(["Light", "Dark", "System"]);
    expect(items(wrapper).map((item) => item.attributes("aria-checked"))).toEqual(["false", "true", "false"]);
    expect(items(wrapper).every((item) => item.find("svg.ui-choice__icon").exists())).toBe(true);
    const checks = items(wrapper).map((item) => item.find(".ui-choice__check").classes("ui-choice__check--off"));
    expect(checks).toEqual([true, false, true]);
    expect(focused(wrapper)).toBe(1);
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });

  it("opens with Enter or Space (a click), ArrowDown on the current item or the first, ArrowUp on the last", async () => {
    const wrapper = theme("dark");
    await key(button(wrapper), "ArrowDown");
    await nextTick();
    expect(items(wrapper)).toHaveLength(3);
    expect(focused(wrapper)).toBe(0);
    await key(wrapper.find("[role=menu]"), "Escape");
    await key(button(wrapper), "ArrowUp");
    await nextTick();
    expect(focused(wrapper)).toBe(2);
  });

  it("moves with arrows (wrapping), Home, End and type-ahead", async () => {
    const wrapper = theme("light");
    await button(wrapper).trigger("click");
    const menu = wrapper.find("[role=menu]");
    await key(menu, "ArrowDown");
    expect(focused(wrapper)).toBe(1);
    await key(menu, "End");
    expect(focused(wrapper)).toBe(2);
    await key(menu, "ArrowDown");
    expect(focused(wrapper)).toBe(0);
    await key(menu, "ArrowUp");
    expect(focused(wrapper)).toBe(2);
    await key(menu, "Home");
    expect(focused(wrapper)).toBe(0);
    await key(menu, "d");
    expect(focused(wrapper)).toBe(1);
  });

  it("Esc closes and returns focus to the button; Tab and a click outside close too", async () => {
    const wrapper = theme();
    await button(wrapper).trigger("click");
    await key(wrapper.find("[role=menu]"), "Escape");
    await nextTick();
    expect(wrapper.find("[role=menu]").exists()).toBe(false);
    expect(document.activeElement).toBe(button(wrapper).element);
    await button(wrapper).trigger("click");
    await key(wrapper.find("[role=menu]"), "Tab");
    expect(wrapper.find("[role=menu]").exists()).toBe(false);
    await button(wrapper).trigger("click");
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    await nextTick();
    expect(wrapper.find("[role=menu]").exists()).toBe(false);
  });

  it("choosing emits, closes and returns focus", async () => {
    const wrapper = theme("system");
    await button(wrapper).trigger("click");
    await items(wrapper)[0]?.trigger("click");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toEqual([["light"]]);
    expect(wrapper.find("[role=menu]").exists()).toBe(false);
    expect(document.activeElement).toBe(button(wrapper).element);
  });

  it("persists the choice through useTheme", async () => {
    const host = defineComponent({
      setup() {
        const t = useTheme({ storageKey: "sw.theme" });
        return () => h(UiThemeSwitch, { modelValue: t.preference.value, "onUpdate:modelValue": t.setPreference });
      },
    });
    const wrapper = mountAttached(host);
    await button(wrapper).trigger("click");
    await items(wrapper)[1]?.trigger("click");
    await nextTick();
    expect(localStorage.getItem("sw.theme")).toBe("dark");
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(button(wrapper).attributes("aria-label")).toBe("Theme: Dark");
  });

  it("segmented: filled and checked when chosen, icon plus label, text kept as the name", () => {
    const wrapper = mountAttached(UiThemeSwitch, { props: { modelValue: "dark", variant: "segmented" } });
    const segments = wrapper.findAll(".ui-choice__segment");
    expect(segments.map((segment) => segment.text())).toEqual(["Light", "Dark", "System"]);
    expect(segments.every((segment) => segment.find("svg.ui-choice__icon").exists() && segment.find("svg.ui-choice__check").exists())).toBe(true);
    expect(wrapper.findAll("input").map((input) => (input.element as HTMLInputElement).checked)).toEqual([false, true, false]);
  });
});

describe("UiLanguageSwitch menu (the default)", () => {
  function language(modelValue = "uk"): Wrapper {
    return mountAttached(UiLanguageSwitch, { props: { modelValue, locales } });
  }

  it("shows a globe icon and the short native name, named for the full one", () => {
    const wrapper = language("uk");
    expect(button(wrapper).find(".ui-choice__short").text()).toBe("Укр");
    expect(button(wrapper).attributes("aria-label")).toBe("Укр, Language: Українська");
    expect(language("en").find(".ui-choice__short").text()).toBe("Eng");
    expect(shortLocaleName({ code: "de", label: "Deutsch" })).toBe("Deu");
  });

  it("lists native full names with lang and a check on the current one", async () => {
    const wrapper = language("uk");
    await button(wrapper).trigger("click");
    expect(items(wrapper).map((item) => item.text())).toEqual(["English", "Українська", "Deutsch"]);
    expect(items(wrapper).map((item) => item.attributes("lang"))).toEqual(["en", "uk", "de"]);
    expect(items(wrapper).map((item) => item.attributes("aria-checked"))).toEqual(["false", "true", "false"]);
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });

  it("picks with the keyboard and persists through useLocale", async () => {
    const host = defineComponent({
      setup() {
        const l = useLocale({ locales: ["en", "uk", "de"], fallback: "en", storageKey: "sw.locale" });
        return () => h(UiLanguageSwitch, { modelValue: l.locale.value, locales, "onUpdate:modelValue": l.setLocale });
      },
    });
    const wrapper = mountAttached(host);
    await key(button(wrapper), "ArrowDown");
    await nextTick();
    await key(wrapper.find("[role=menu]"), "End");
    await items(wrapper)[2]?.trigger("click");
    await nextTick();
    expect(localStorage.getItem("sw.locale")).toBe("de");
    expect(document.documentElement.getAttribute("lang")).toBe("de");
    expect(button(wrapper).attributes("aria-label")).toBe("Deu, Language: Deutsch");
  });

  it("hides itself with fewer than two locales", () => {
    const one = mountAttached(UiLanguageSwitch, { props: { modelValue: "en", locales: [{ code: "en", label: "English" }] } });
    expect(one.find(".ui-choice").exists()).toBe(false);
    expect(mountAttached(UiLanguageSwitch, { props: { modelValue: "en", locales: [] } }).find(".ui-choice").exists()).toBe(false);
  });

  it("works inside a v-model ref", async () => {
    const value = ref("en");
    const wrapper = mountAttached(
      defineComponent({ render: () => h(UiLanguageSwitch, { modelValue: value.value, locales, "onUpdate:modelValue": (v: string) => (value.value = v) }) }),
    );
    await button(wrapper).trigger("click");
    await items(wrapper)[1]?.trigger("click");
    expect(value.value).toBe("uk");
  });
});

describe("switcher styles", () => {
  const css = readFileSync(resolve(process.cwd(), "src/theme/theme.css"), "utf8");

  it("keeps 40 px targets, 44 px on coarse pointers, visible focus and reduced motion", () => {
    expect(css).toContain("--_target: 40px");
    expect(css).toMatch(/pointer: coarse\) \{ \.ui-choice \{ --_target: 44px/);
    expect(css).toContain(":focus-visible");
    expect(css).toContain("prefers-reduced-motion: no-preference");
  });

  it("takes colours from tokens and never from the accent colour", () => {
    expect(css).toContain("--ui-choice-selected-bg");
    expect(css).not.toMatch(/#[0-9a-f]{3,6}\b|orange|var\(--v-theme-primary/i);
  });
});
