import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick, provide } from "vue";

import { pickLocale, uiLocaleConfigKey, UiLanguageSwitch, useLocale } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute("lang");
});
afterEach(cleanup);

describe("pickLocale", () => {
  const offered = ["en", "uk", "de"];
  it.each([
    ["stored wins", "de", ["uk"], "de"],
    ["stored not offered, browser used", "fr", ["uk-UA"], "uk"],
    ["region to language", undefined, ["uk-UA", "en"], "uk"],
    ["first language that matches", undefined, ["fr-FR", "de-AT", "en"], "de"],
    ["case and underscore", undefined, ["UK_ua"], "uk"],
    ["nothing matches", undefined, ["fr"], "en"],
    ["no languages", null, [], "en"],
  ])("%s", (_name, stored, languages, expected) => {
    expect(pickLocale({ locales: offered, stored, browserLanguages: languages, fallback: "en" })).toBe(expected);
  });

  it("matches a regional locale from a bare language", () => {
    expect(pickLocale({ locales: ["pt-BR", "en"], stored: undefined, browserLanguages: ["pt"], fallback: "en" })).toBe("pt-BR");
    expect(pickLocale({ locales: ["pt-BR", "pt-PT"], stored: undefined, browserLanguages: ["pt-PT"], fallback: "en" })).toBe("pt-PT");
  });
});

describe("useLocale", () => {
  it("picks the browser language, sets lang, persists and ignores unknown codes", () => {
    const { locale, setLocale } = useLocale({ locales: ["en", "uk"], storageKey: "l", fallback: "en", browserLanguages: ["uk-UA"] });
    expect(locale.value).toBe("uk");
    expect(document.documentElement.lang).toBe("uk");
    setLocale("en");
    expect(localStorage.getItem("l")).toBe("en");
    expect(document.documentElement.lang).toBe("en");
    setLocale("xx");
    expect(locale.value).toBe("en");
    expect(useLocale({ locales: ["en", "uk"], storageKey: "l", fallback: "uk", browserLanguages: [] }).locale.value).toBe("en");
  });

  it("works with blocked storage", () => {
    const storage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    const { locale, setLocale } = useLocale({ locales: ["en", "uk"], fallback: "en", browserLanguages: [], storage });
    expect(() => setLocale("uk")).not.toThrow();
    expect(locale.value).toBe("uk");
  });

  it("calls save, applies load, and survives a failing hook", async () => {
    const save = vi.fn().mockRejectedValue(new Error("offline"));
    const { locale, setLocale } = useLocale({ locales: ["en", "uk"], storageKey: "l2", fallback: "en", browserLanguages: [], save, load: () => "uk" });
    await nextTick();
    await Promise.resolve();
    expect(locale.value).toBe("uk");
    setLocale("en");
    expect(save).toHaveBeenCalledWith("en");
    const bad = useLocale({ locales: ["en"], storageKey: "l3", fallback: "en", browserLanguages: [], load: () => Promise.reject(new Error("x")) });
    await Promise.resolve();
    expect(bad.locale.value).toBe("en");
  });
});

describe("UiLanguageSwitch (segmented)", () => {
  const locales = [
    { code: "en", label: "English" },
    { code: "uk", label: "Українська" },
  ];
  const seg = { variant: "segmented", locales } as const;

  it("is a labelled radio group bound with v-model, each option with its lang", async () => {
    const wrapper = mountAttached(UiLanguageSwitch, { props: { ...seg, modelValue: "en" } });
    expect(wrapper.find("legend").text()).toBe("Language");
    const radios = wrapper.findAll("input[type=radio]");
    expect(radios.map((radio) => radio.attributes("value"))).toEqual(["en", "uk"]);
    expect(wrapper.findAll("label").map((label) => label.attributes("lang"))).toEqual(["en", "uk"]);
    expect(wrapper.findAll("label").map((label) => label.text())).toEqual(["Eng", "Укр"]);
    await radios[1]?.setValue(true);
    expect(wrapper.emitted("update:modelValue")).toEqual([["uk"]]);
  });

  it("takes its label from the config or the prop", () => {
    const host = defineComponent({
      setup() {
        provide(uiLocaleConfigKey, { text: { label: "Мова" } });
        return () => h(UiLanguageSwitch, { ...seg, modelValue: "en" });
      },
    });
    expect(mountAttached(host).find("legend").text()).toBe("Мова");
    expect(mountAttached(UiLanguageSwitch, { props: { ...seg, modelValue: "en", label: "Lang" } }).find("legend").text()).toBe("Lang");
  });

  it("compact keeps the caption as the legend but hides it visually", async () => {
    const wrapper = mountAttached(UiLanguageSwitch, { props: { ...seg, modelValue: "en", compact: true } });
    expect(wrapper.find("legend").text()).toBe("Language");
    expect(wrapper.find("legend").classes()).toContain("ui-choice__legend--sr");
    expect(wrapper.find(".ui-language-switch").classes()).toContain("ui-language-switch--compact");
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });

  it("has no axe violations", async () => {
    const wrapper = mountAttached(UiLanguageSwitch, { props: { ...seg, modelValue: "en" } });
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });
});
