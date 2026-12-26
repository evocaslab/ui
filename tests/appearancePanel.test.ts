import { mount } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, nextTick } from "vue";

import { appearanceInitScript, DEFAULT_APPEARANCE, readAppearance, watchStoredAppearance, writeAppearance } from "../src/theme/appearanceState";
import { APPEARANCE_KEY, paintStored } from "../src/theme/appearanceCore";
import UiAppearancePanel from "../src/UiAppearancePanel.vue";
import UiContextActions from "../src/UiContextActions.vue";
import { axeOptions } from "./helpers";

const root = document.documentElement;
const stored = (): unknown => JSON.parse(localStorage.getItem(APPEARANCE_KEY) ?? "null");
const defaults = { preset: "light" };
const ATTRIBUTES = ["data-font", "data-font-size", "data-motion", "data-context-menus", "data-sr-mode"];
const painted = (): unknown => ({
  attributes: ATTRIBUTES.map((name) => root.getAttribute(name)),
  font: root.style.getPropertyValue("--ui-font-body"),
  scale: root.style.getPropertyValue("--ui-font-scale"),
});

let wrapper: ReturnType<typeof mount> | undefined;
function open(): NonNullable<typeof wrapper> {
  wrapper = mount(UiAppearancePanel, {
    attachTo: document.body,
    props: { defaults },
    slots: { advanced: '<button type="button" id="own">Own setting</button>' },
  });
  return wrapper;
}

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  localStorage.clear();
  root.removeAttribute("style");
  for (const name of [...ATTRIBUTES, "data-theme", "data-contrast"]) root.removeAttribute(name);
});

describe("UiAppearancePanel", () => {
  it("offers theme, contrast, font and size, and per-scheme controls", async () => {
    const panel = open();
    const text = panel.text();
    for (const label of ["Appearance", "Mode", "Contrast", "Font", "Font size", "Light theme", "Dark theme"]) expect(text).toContain(label);
    const [font, size] = panel.findAll("select");
    await font?.setValue("serif");
    await size?.setValue("2");
    expect(stored()).toEqual({ font: "serif", fontSize: 2 });
    expect(root.getAttribute("data-font")).toBe("serif");
    expect(root.style.getPropertyValue("--ui-font-body")).toContain("Georgia");
    expect(root.style.getPropertyValue("--ui-font-scale")).toBe("2");
  });

  it("keeps the toggles and the app slot in a collapsed section reachable by keyboard", async () => {
    const panel = open();
    const trigger = panel.get(".ui-collapsible__trigger");
    const region = panel.get(".ui-collapsible__region");
    expect(trigger.element.tagName).toBe("BUTTON");
    expect(trigger.attributes("aria-expanded")).toBe("false");
    expect(region.attributes("inert")).toBeDefined();
    await trigger.trigger("click");
    expect(trigger.attributes("aria-expanded")).toBe("true");
    expect(region.attributes("inert")).toBeUndefined();
    expect(region.find("#own").exists()).toBe(true);
    for (const control of region.findAll("input,button")) expect(control.attributes("tabindex")).not.toBe("-1");
    const results = await axe.run(panel.element, axeOptions);
    expect(results.violations).toEqual([]);
  });

  it("turns motion, context menus and the screen reader hint into attributes, and Reset clears all", async () => {
    const panel = open();
    const [motion, menus, reader] = panel.findAll<HTMLInputElement>(".ui-appearance__check input");
    await motion?.setValue(true);
    await menus?.setValue(false);
    await reader?.setValue(true);
    expect(stored()).toEqual({ motion: "reduce", customContextMenus: false, screenReaderMode: true });
    expect(root.getAttribute("data-motion")).toBe("reduce");
    expect(root.getAttribute("data-context-menus")).toBe("native");
    expect(root.hasAttribute("data-sr-mode")).toBe(true);
    await panel.get(".ui-theme-panel__actions button").trigger("click");
    expect(stored()).toBeNull();
    expect(root.hasAttribute("data-motion")).toBe(false);
    expect(root.hasAttribute("data-context-menus")).toBe(false);
    expect(panel.emitted("reset")).toHaveLength(1);
  });

  it("short, offers Reset once a choice beside the theme differs", async () => {
    wrapper = mount(UiAppearancePanel, { attachTo: document.body, props: { defaults, compact: true, collapsible: true } });
    expect(wrapper.find(".ui-theme-panel__actions").exists()).toBe(false);
    await wrapper.findAll("select")[1]?.setValue("1.5");
    await wrapper.get(".ui-theme-panel__actions button").trigger("click");
    expect(stored()).toBeNull();
    expect(wrapper.find(".ui-theme-panel__actions").exists()).toBe(false);
  });

  it("follows a change from another window", async () => {
    const panel = open();
    writeAppearance({ ...DEFAULT_APPEARANCE, fontSize: 1.5 });
    globalThis.dispatchEvent(new StorageEvent("storage", { key: APPEARANCE_KEY }));
    await nextTick();
    expect(panel.findAll("select")[1]?.element.value).toBe("1.5");
    expect(root.style.getPropertyValue("--ui-font-scale")).toBe("1.5");
  });
});

describe("stored appearance", () => {
  const values = [
    { font: "mono", fontSize: 1.25, motion: "reduce", customContextMenus: false, screenReaderMode: true },
    { font: "nope", fontSize: 9, motion: "full" },
  ];

  it("reads bad values as the defaults", () => {
    localStorage.setItem(APPEARANCE_KEY, JSON.stringify(values[1]));
    expect(readAppearance()).toEqual(DEFAULT_APPEARANCE);
  });

  it("is painted the same by the inline head script, theme-init.js and the app start", () => {
    for (const value of values) {
      localStorage.setItem(APPEARANCE_KEY, JSON.stringify(value));
      const stop = watchStoredAppearance();
      const expected = painted();
      stop();
      root.removeAttribute("style");
      for (const name of ATTRIBUTES) root.removeAttribute(name);
      (0, eval)(appearanceInitScript());
      expect(painted()).toEqual(expected);
      paintStored(root, localStorage, { key: "none", modeKey: "none", dark: false, strong: false });
      expect(painted()).toEqual(expected);
    }
  });
});

describe("context menus turned off", () => {
  const Row = defineComponent({
    render: () => h(UiContextActions, { items: [{ key: "open", label: "Open" }], focusable: true }, { default: () => "Row" }),
  });

  it.each([
    [true, true, false],
    [false, false, true],
  ])("app menus %s: the app menu opens %s, the browser menu opens %s", async (custom, opens, native) => {
    writeAppearance({ ...DEFAULT_APPEARANCE, customContextMenus: custom });
    const stop = watchStoredAppearance();
    const row = mount(Row, { attachTo: document.body });
    const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    row.element.dispatchEvent(event);
    await nextTick();
    expect(event.defaultPrevented).toBe(!native);
    expect(row.find("[role=menu]").exists()).toBe(opens);
    const key = new KeyboardEvent("keydown", { key: "F10", shiftKey: true, bubbles: true, cancelable: true });
    row.element.dispatchEvent(key);
    expect(key.defaultPrevented).toBe(!native);
    row.unmount();
    stop();
  });
});
