// Shell v2 slice 2 (B-261204-shell-menu-modes-and-prefs): the four menu modes, the hover overlay and its pin, the foot's
// mode chooser, the `[` key, the aliases, and the remembered preferences.
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick } from "vue";

import { browserShellPrefsStore, defineNav, normalizeMode, UiAppShell, UiNav, type ShellPrefs, type ShellPrefsStore } from "../src";
import { REVEAL_DELAYS } from "../src/shell/navReveal";
import { axeOptions, cleanup, mountAttached } from "./helpers";

const groups = defineNav([{ id: "g", label: "Work", items: [{ id: "a", label: "Alpha", to: "/a" }] }]);

function mountShell(props: Record<string, unknown> = {}) {
  return mountAttached(
    defineComponent({
      render: () =>
        h(UiAppShell, { title: "T", path: "/a", ...props }, {
          brand: ({ variant }: { variant: string }) => h("span", { "data-variant": variant }, "Brand"),
          nav: ({ collapsed }: { collapsed: boolean }) => h(UiNav, { groups, url: "/a", label: "Main", collapsed }),
          default: () => h("p", "Content"),
        }),
    }),
  );
}
const pointer = (type: string, pointerType = "mouse"): Event => Object.assign(new Event(type, { bubbles: false }), { pointerType });
const key = (init: KeyboardEventInit, target: EventTarget = document.body): void => void target.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init }));

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "", addEventListener() {}, removeEventListener() {} }));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("menu modes: layout", () => {
  it.each([
    ["full", { collapsed: false, hover: false, drawer: false }],
    ["compact", { collapsed: true, hover: false, drawer: false }],
    ["hover", { collapsed: true, hover: true, drawer: false }],
    ["hidden", { collapsed: false, hover: false, drawer: true }],
  ])("%s", (mode, expected) => {
    const classes = mountShell({ menu: mode }).get(".ui-shell").classes();
    expect(classes.includes("ui-shell--collapsed")).toBe(expected.collapsed);
    expect(classes.includes("ui-shell--hover")).toBe(expected.hover);
    expect(classes.includes("ui-shell--drawer")).toBe(expected.drawer);
  });

  it("expanded and rail are aliases of full and compact", () => {
    expect(normalizeMode("expanded")).toBe("full");
    expect(normalizeMode("rail")).toBe("compact");
    expect(mountShell({ menu: "rail" }).get(".ui-shell").classes()).toContain("ui-shell--collapsed");
    expect(mountShell({ menu: "expanded" }).get(".ui-shell").classes()).not.toContain("ui-shell--collapsed");
  });

  it("hover keeps the icons in the page and does not widen until the pointer rests on the menu", () => {
    const wrapper = mountShell({ menu: "hover" });
    expect(wrapper.get(".ui-shell__rail-head [data-variant]").attributes("data-variant")).toBe("mark");
    expect(wrapper.get(".ui-nav").classes()).toContain("ui-nav--collapsed");
    expect(wrapper.get(".ui-shell").classes()).not.toContain("ui-shell--peek");
  });
});

describe("hover mode", () => {
  it("widens 150 ms after the pointer rests on the menu and narrows 300 ms after it left", async () => {
    const wrapper = mountShell({ menu: "hover" });
    const rail = wrapper.get(".ui-shell__rail").element;
    rail.dispatchEvent(pointer("pointerenter"));
    await vi.advanceTimersByTimeAsync(REVEAL_DELAYS.open - 1);
    expect(wrapper.get(".ui-shell").classes()).not.toContain("ui-shell--peek");
    await vi.advanceTimersByTimeAsync(1);
    expect(wrapper.get(".ui-shell").classes()).toContain("ui-shell--peek");
    expect(wrapper.get(".ui-nav").classes()).not.toContain("ui-nav--collapsed");
    expect(wrapper.get(".ui-shell__rail-head [data-variant]").attributes("data-variant")).toBe("full");
    // The page column does not move: the layout class stays on the icon column.
    expect(wrapper.get(".ui-shell").classes()).toContain("ui-shell--collapsed");
    rail.dispatchEvent(pointer("pointerleave"));
    await vi.advanceTimersByTimeAsync(REVEAL_DELAYS.close - 1);
    expect(wrapper.get(".ui-shell").classes()).toContain("ui-shell--peek");
    await vi.advanceTimersByTimeAsync(1);
    expect(wrapper.get(".ui-shell").classes()).not.toContain("ui-shell--peek");
  });

  it("a pointer that leaves before the open delay widens nothing; touch has no hover", async () => {
    const wrapper = mountShell({ menu: "hover" });
    const rail = wrapper.get(".ui-shell__rail").element;
    rail.dispatchEvent(pointer("pointerenter"));
    await vi.advanceTimersByTimeAsync(100);
    rail.dispatchEvent(pointer("pointerleave"));
    rail.dispatchEvent(pointer("pointerenter", "touch"));
    await vi.advanceTimersByTimeAsync(1000);
    expect(wrapper.get(".ui-shell").classes()).not.toContain("ui-shell--peek");
  });

  it("keyboard focus inside the menu widens it at once, and focus leaving or Esc narrows it", async () => {
    const wrapper = mountShell({ menu: "hover" });
    const link = wrapper.get(".ui-shell__rail a").element as HTMLElement;
    link.focus();
    await nextTick();
    expect(wrapper.get(".ui-shell").classes()).toContain("ui-shell--peek");
    key({ key: "Escape" });
    await nextTick();
    expect(wrapper.get(".ui-shell").classes()).not.toContain("ui-shell--peek");
    link.blur();
    link.focus();
    await nextTick();
    expect(wrapper.get(".ui-shell").classes()).toContain("ui-shell--peek");
    link.blur();
    await nextTick();
    expect(wrapper.get(".ui-shell").classes()).not.toContain("ui-shell--peek");
  });

  it("the pin switches to full and the widened menu stays", async () => {
    const wrapper = mountShell({ menu: "hover" });
    expect(wrapper.find("[data-testid=shell-pin]").exists()).toBe(false);
    wrapper.get(".ui-shell__rail").element.dispatchEvent(pointer("pointerenter"));
    await vi.advanceTimersByTimeAsync(REVEAL_DELAYS.open);
    const pin = wrapper.get("[data-testid=shell-pin]");
    expect(pin.attributes("aria-label")).toBe("Pin the menu open");
    await pin.trigger("click");
    expect(wrapper.findComponent(UiAppShell).emitted("update:menu")).toEqual([["full"]]);
  });

  it("passes axe, widened", async () => {
    const wrapper = mountShell({ menu: "hover" });
    wrapper.get(".ui-shell__rail").element.dispatchEvent(pointer("pointerenter"));
    await vi.advanceTimersByTimeAsync(REVEAL_DELAYS.open);
    vi.useRealTimers();
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });
});

describe("the foot's mode chooser", () => {
  it("is a disclosure named for the mode, with four radio buttons, and replaces the collapse row", async () => {
    const wrapper = mountShell();
    expect(wrapper.find("[data-testid=nav-toggle]").exists()).toBe(false);
    const button = wrapper.get("[data-testid=nav-mode]");
    expect(button.attributes()).toMatchObject({ "aria-expanded": "false", "aria-label": "Menu: Full" });
    await button.trigger("click");
    expect(button.attributes("aria-expanded")).toBe("true");
    const radios = wrapper.findAll("[data-testid=nav-mode-group] input[type=radio]");
    expect(radios.map((radio) => (radio.element as HTMLInputElement).value)).toEqual(["full", "compact", "hover", "hidden"]);
    expect((wrapper.get("[data-testid=nav-mode-full]").element as HTMLInputElement).checked).toBe(true);
    expect(wrapper.get("[data-testid=nav-mode-group]").attributes("role")).toBe("radiogroup");
  });

  it("picking a mode applies it, emits update:menu and names the new mode; Esc closes and returns the focus", async () => {
    const onMenu = vi.fn();
    const wrapper = mountShell({ "onUpdate:menu": onMenu });
    await wrapper.get("[data-testid=nav-mode]").trigger("click");
    await wrapper.get("[data-testid=nav-mode-hover]").trigger("change");
    expect(onMenu).toHaveBeenCalledWith("hover");
    expect(wrapper.get(".ui-shell").classes()).toContain("ui-shell--hover");
    expect(wrapper.get("[data-testid=nav-mode]").attributes("aria-label")).toBe("Menu: Hover");
    const button = wrapper.get("[data-testid=nav-mode]").element as HTMLElement;
    (wrapper.get("[data-testid=nav-mode-hover]").element as HTMLElement).focus();
    await wrapper.get("[data-testid=nav-mode-group]").trigger("keydown", { key: "Escape" });
    expect(wrapper.get("[data-testid=nav-mode]").attributes("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(button);
  });

  it("hidden mode still has the chooser in its drawer, so the user can come back; narrow has none", async () => {
    const hidden = mountShell({ menu: "hidden" });
    await hidden.get("[data-testid=shell-menu-open]").trigger("click");
    expect(hidden.find("[data-testid=nav-mode]").exists()).toBe(true);
    cleanup();
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query !== "", addEventListener() {}, removeEventListener() {} }));
    expect(mountShell().find("[data-testid=nav-mode]").exists()).toBe(false);
  });

  it("passes axe, open", async () => {
    const wrapper = mountShell();
    await wrapper.get("[data-testid=nav-mode]").trigger("click");
    vi.useRealTimers();
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });
});

describe("the [ key", () => {
  it("switches between the last two modes used, not while typing, and not narrow", async () => {
    const wrapper = mountShell();
    key({ key: "[" });
    await nextTick();
    expect(wrapper.get("[data-testid=nav-mode]").attributes("aria-label")).toBe("Menu: Compact");
    key({ key: "[" });
    await nextTick();
    expect(wrapper.get("[data-testid=nav-mode]").attributes("aria-label")).toBe("Menu: Full");
    await wrapper.get("[data-testid=nav-mode]").trigger("click");
    await wrapper.get("[data-testid=nav-mode-hover]").trigger("change");
    key({ key: "[" });
    await nextTick();
    expect(wrapper.get("[data-testid=nav-mode]").attributes("aria-label")).toBe("Menu: Full");
    key({ key: "[" });
    await nextTick();
    expect(wrapper.get("[data-testid=nav-mode]").attributes("aria-label")).toBe("Menu: Hover");
    const input = document.createElement("input");
    document.body.append(input);
    key({ key: "[" }, input);
    await nextTick();
    expect(wrapper.get("[data-testid=nav-mode]").attributes("aria-label")).toBe("Menu: Hover");
    input.remove();
  });
});

describe("remembered preferences", () => {
  it("remembers the mode in the browser under ui.shell.<key>.v2 and restores it after a reload", async () => {
    const first = mountShell({ persistKey: "app" });
    await first.get("[data-testid=nav-mode]").trigger("click");
    await first.get("[data-testid=nav-mode-compact]").trigger("change");
    expect(localStorage.getItem("ui.shell.app.v2")).toBe('{"mode":"compact","side":"start"}');
    cleanup();
    expect(mountShell({ persistKey: "app" }).get(".ui-shell").classes()).toContain("ui-shell--collapsed");
  });

  it("an app's own store is read first and written to, and its async read shows the mode when it arrives", async () => {
    const writes: ShellPrefs[] = [];
    const store: ShellPrefsStore = {
      read: () => Promise.resolve({ mode: "hover" }),
      write: (prefs) => void writes.push(prefs),
    };
    const wrapper = mountShell({ prefs: store });
    expect(wrapper.get(".ui-shell").classes()).not.toContain("ui-shell--hover");
    await flushPromises();
    expect(wrapper.get(".ui-shell").classes()).toContain("ui-shell--hover");
    await wrapper.get("[data-testid=nav-mode]").trigger("click");
    await wrapper.get("[data-testid=nav-mode-hidden]").trigger("change");
    await flushPromises();
    expect(writes).toEqual([{ mode: "hidden", side: "start" }]);
  });
});

describe("browserShellPrefsStore", () => {
  const storage = (initial: Record<string, string>) => {
    const data = new Map(Object.entries(initial));
    return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
  };

  it.each([
    ["true", "compact"],
    ["false", "full"],
    ['"hidden"', "hidden"],
  ])("reads the v1 key %s once as %s and writes v2", (v1, mode) => {
    const kv = storage({ "ui.rail.nav.v1": v1 });
    const store = browserShellPrefsStore("nav", kv);
    expect(store.read()).toEqual({ mode });
    expect(kv.data.get("ui.shell.nav.v2")).toBe(JSON.stringify({ mode, side: "start" }));
    // v2 wins from now on, a later change of the v1 key is not read.
    kv.data.set("ui.rail.nav.v1", mode === "full" ? "true" : "false");
    expect(store.read()).toEqual({ mode, side: "start" });
  });

  it("returns nothing for an empty or unusable store and drops invalid values", () => {
    expect(browserShellPrefsStore("nav", storage({})).read()).toBeUndefined();
    expect(browserShellPrefsStore("nav", storage({ "ui.rail.nav.v1": '"x"' })).read()).toBeUndefined();
    expect(browserShellPrefsStore("nav", storage({ "ui.shell.nav.v2": '{"mode":"sideways","side":"end"}' })).read()).toEqual({ side: "end" });
    expect(browserShellPrefsStore("nav", storage({ "ui.shell.nav.v2": '{"mode":"rail"}' })).read()).toEqual({ mode: "compact" });
  });
});
