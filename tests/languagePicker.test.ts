// UiLanguageSwitch that scales (segmented, menu, menu with a filter) and its optional flags: 2, 5 and 20 options.
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { nextTick } from "vue";

import { localeDirection, UiLanguageSwitch } from "../src";
import type { LocaleOption } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

beforeEach(() => document.documentElement.removeAttribute("lang"));
afterEach(cleanup);

const BASE: LocaleOption[] = [
  { code: "en", label: "English", flag: "GB" },
  { code: "uk", label: "Українська", short: "Укр", flag: "UA" },
  { code: "de", label: "Deutsch", flag: "DE" },
  { code: "fr", label: "Français", flag: "FR" },
  { code: "ar", label: "العربية" },
];
const MORE = ["pl", "nl", "it", "es", "ro", "bg", "lt", "et", "hu", "pt", "cs", "sk", "sl", "hr", "sv"];

function make(count: number): LocaleOption[] {
  if (count <= BASE.length) return BASE.slice(0, count);
  return [...BASE, ...MORE.slice(0, count - BASE.length).map((code) => ({ code, label: `Lang ${code}` }))];
}

type Wrapper = ReturnType<typeof mountAttached>;
function mountSwitch(count: number, props: Record<string, unknown> = {}): Wrapper {
  return mountAttached(UiLanguageSwitch, { props: { modelValue: "en", locales: make(count), ...props } });
}
const items = (wrapper: Wrapper) => wrapper.findAll("[role=menuitemradio]");
const trigger = (wrapper: Wrapper) => wrapper.find("button.ui-choice__button");
const search = (wrapper: Wrapper) => wrapper.find("input[type=search]");

describe("variant auto scales with the option count", () => {
  it("2 and 4 options are a segmented radio group", () => {
    for (const count of [2, 4]) {
      const wrapper = mountSwitch(count, { variant: "auto" });
      expect(wrapper.findAll("input[type=radio]")).toHaveLength(count);
      expect(trigger(wrapper).exists()).toBe(false);
      wrapper.unmount();
    }
  });

  it("5 options are a menu without a filter field", async () => {
    const wrapper = mountSwitch(5, { variant: "auto" });
    expect(wrapper.find("input[type=radio]").exists()).toBe(false);
    await trigger(wrapper).trigger("click");
    expect(items(wrapper)).toHaveLength(5);
    expect(search(wrapper).exists()).toBe(false);
  });

  it("20 options are a menu with a filter field", async () => {
    const wrapper = mountSwitch(20, { variant: "auto" });
    await trigger(wrapper).trigger("click");
    expect(items(wrapper)).toHaveLength(20);
    expect(search(wrapper).exists()).toBe(true);
    expect(search(wrapper).attributes("aria-label")).toBe("Filter languages");
  });

  it("thresholds are props and variant overrides auto", async () => {
    expect(mountSwitch(5, { variant: "auto", segmentedMax: 6 }).findAll("input[type=radio]")).toHaveLength(5);
    const wrapper = mountSwitch(5, { searchMin: 5 });
    await trigger(wrapper).trigger("click");
    expect(search(wrapper).exists()).toBe(true);
    expect(mountSwitch(5, { variant: "segmented" }).findAll("input[type=radio]")).toHaveLength(5);
    const long = mountSwitch(20, { variant: "menu", searchable: false });
    await trigger(long).trigger("click");
    expect(search(long).exists()).toBe(false);
  });

  it("the default variant stays the menu, with no filter below 12", async () => {
    const wrapper = mountSwitch(3);
    await trigger(wrapper).trigger("click");
    expect(items(wrapper)).toHaveLength(3);
    expect(search(wrapper).exists()).toBe(false);
  });
});

describe("filter", () => {
  it("narrows by name, short name and code, ignoring case and accents", async () => {
    const wrapper = mountSwitch(20, { variant: "auto" });
    await trigger(wrapper).trigger("click");
    await search(wrapper).setValue("FRANCAIS");
    expect(items(wrapper).map((item) => item.attributes("lang"))).toEqual(["fr"]);
    await search(wrapper).setValue("укр");
    expect(items(wrapper).map((item) => item.attributes("lang"))).toEqual(["uk"]);
    await search(wrapper).setValue("zzz");
    expect(items(wrapper)).toHaveLength(0);
    expect(wrapper.find("[role=status]").text()).toBe("No language found");
  });

  it("opens on the field, the arrows move into the list and back, Enter picks the first match, Escape closes", async () => {
    const wrapper = mountSwitch(20, { variant: "auto" });
    await trigger(wrapper).trigger("click");
    expect(document.activeElement).toBe(search(wrapper).element);
    await search(wrapper).trigger("keydown", { key: "ArrowDown" });
    expect(document.activeElement).toBe(items(wrapper)[0]?.element);
    await items(wrapper)[0]?.trigger("keydown", { key: "ArrowUp" });
    expect(document.activeElement).toBe(search(wrapper).element);
    await search(wrapper).setValue("deu");
    await search(wrapper).trigger("keydown", { key: "Enter" });
    expect(wrapper.emitted("update:modelValue")).toEqual([["de"]]);
    expect(wrapper.find("[role=menu]").exists()).toBe(false);
    expect(document.activeElement).toBe(trigger(wrapper).element);

    await trigger(wrapper).trigger("click");
    await search(wrapper).trigger("keydown", { key: "Escape" });
    expect(wrapper.find("[role=menu]").exists()).toBe(false);
    expect(document.activeElement).toBe(trigger(wrapper).element);
  });

  it("a letter typed on an item goes to the field; the query resets on reopening", async () => {
    const wrapper = mountSwitch(20, { variant: "auto" });
    await trigger(wrapper).trigger("click");
    await search(wrapper).setValue("fr");
    await search(wrapper).trigger("keydown", { key: "ArrowDown" });
    await items(wrapper)[0]?.trigger("keydown", { key: "x" });
    expect(document.activeElement).toBe(search(wrapper).element);
    await items(wrapper)[0]?.trigger("click");
    await trigger(wrapper).trigger("click");
    expect((search(wrapper).element as HTMLInputElement).value).toBe("");
    expect(items(wrapper)).toHaveLength(20);
  });
});

describe("keyboard without a filter", () => {
  it("the 5-option menu keeps the arrow, Home, End and Escape behaviour", async () => {
    const wrapper = mountSwitch(5, { variant: "auto" });
    await trigger(wrapper).trigger("keydown", { key: "ArrowDown" });
    expect(document.activeElement).toBe(items(wrapper)[0]?.element);
    await items(wrapper)[0]?.trigger("keydown", { key: "End" });
    expect(document.activeElement).toBe(items(wrapper)[4]?.element);
    await items(wrapper)[4]?.trigger("keydown", { key: "Escape" });
    expect(wrapper.find("[role=menu]").exists()).toBe(false);
  });

  it("the segmented group is native radios: one tab stop, each with its own lang", () => {
    const wrapper = mountSwitch(4, { variant: "auto" });
    expect(wrapper.findAll("label").map((label) => label.attributes("lang"))).toEqual(["en", "uk", "de", "fr"]);
    expect(wrapper.findAll("input[type=radio]").every((input) => input.attributes("name") === wrapper.find("input").attributes("name"))).toBe(true);
  });
});

describe("flags", () => {
  it("are off by default: no picture anywhere", async () => {
    const wrapper = mountSwitch(4, { variant: "menu" });
    await trigger(wrapper).trigger("click");
    expect(wrapper.find(".ui-choice__flag").exists()).toBe(false);
    expect(mountSwitch(3, { variant: "segmented" }).find(".ui-choice__flag").exists()).toBe(false);
  });

  it("when on, are decorative next to the name in the button, the menu and the group; the text stays", async () => {
    const menu = mountSwitch(5, { flags: true });
    expect(trigger(menu).find(".ui-choice__flag").attributes("aria-hidden")).toBe("true");
    await trigger(menu).trigger("click");
    // Four of five options have a region (the Arabic one has none): no flag, the name is still there.
    expect(menu.findAll(".ui-choice__flag")).toHaveLength(1 + 4);
    expect(items(menu).map((item) => item.text())).toEqual(["English", "Українська", "Deutsch", "Français", "العربية"]);
    expect(items(menu)[4]?.find(".ui-choice__flag").exists()).toBe(false);
    expect(trigger(menu).attributes("aria-label")).toBe("Eng, Language: English");

    const group = mountSwitch(4, { variant: "segmented", flags: true });
    expect(group.findAll("label .ui-choice__flag")).toHaveLength(4);
    expect(group.find("fieldset").classes()).toContain("ui-choice--flags");
    expect(group.findAll("label").map((label) => label.text())).toEqual(["Eng", "Укр", "Deu", "Fra"]);
  });

  it("a region the lib cannot draw shows no flag, and case does not matter", async () => {
    const wrapper = mountAttached(UiLanguageSwitch, {
      props: { modelValue: "a", flags: true, locales: [{ code: "a", label: "Alpha", flag: "ua" }, { code: "b", label: "Beta", flag: "ZZ" }] },
    });
    await trigger(wrapper).trigger("click");
    expect(items(wrapper)[0]?.find(".ui-choice__flag").exists()).toBe(true);
    expect(items(wrapper)[1]?.find(".ui-choice__flag").exists()).toBe(false);
  });
});

describe("language and direction", () => {
  it("every option keeps its own lang; right-to-left ones get dir", async () => {
    const wrapper = mountSwitch(5);
    await trigger(wrapper).trigger("click");
    expect(items(wrapper).map((item) => item.attributes("lang"))).toEqual(["en", "uk", "de", "fr", "ar"]);
    expect(items(wrapper).map((item) => item.attributes("dir"))).toEqual([undefined, undefined, undefined, undefined, "rtl"]);
  });

  it("localeDirection: explicit dir wins, else by primary language", () => {
    expect(localeDirection({ code: "he-IL", label: "עברית" })).toBe("rtl");
    expect(localeDirection({ code: "uk", label: "Українська" })).toBeUndefined();
    expect(localeDirection({ code: "xx", label: "X", dir: "rtl" })).toBe("rtl");
  });
});

describe("accessibility (axe)", () => {
  it.each([
    ["segmented, 2 options", 2, { variant: "auto" }, false],
    ["segmented with flags", 4, { variant: "auto", flags: true }, false],
    ["menu, 5 options with flags", 5, { variant: "auto", flags: true }, true],
    ["menu with filter, 20 options", 20, { variant: "auto", flags: true }, true],
  ])("%s has no violations", async (_name, count, props, open) => {
    const wrapper = mountSwitch(count, props);
    if (open) {
      await trigger(wrapper).trigger("click");
      await nextTick();
    }
    const result = await axe.run(wrapper.element, axeOptions);
    expect(result.violations.map((violation) => violation.id)).toEqual([]);
  });
});
