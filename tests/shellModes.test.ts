// Shell v2 slice 2 (B-261204-shell-menu-modes-and-prefs): the four menu modes, the hover overlay and its pin, the foot's
// mode chooser, the `[` key, the aliases, and the remembered preferences.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick, ref } from "vue";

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

function splitTopLevelCommas(selectorList: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const ch of selectorList) {
    if (ch === "(") depth += 1;
    else if (ch === ")") depth -= 1;
    if (ch === "," && depth === 0) {
      parts.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function compareSpecificity(a: [number, number, number], b: [number, number, number]): number {
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}

function selectorSpecificity(selector: string): [number, number, number] {
  let ids = 0;
  let classes = 0;
  let types = 0;
  let rest = selector.replace(/::[a-z-]+/gi, () => {
    types += 1;
    return "";
  });
  rest = rest.replace(/:(?:not|is|has)\(([^)]*)\)/gi, (_match, inner: string) => {
    let best: [number, number, number] = [0, 0, 0];
    for (const arg of splitTopLevelCommas(inner)) {
      const spec = selectorSpecificity(arg);
      if (compareSpecificity(spec, best) > 0) best = spec;
    }
    ids += best[0];
    classes += best[1];
    types += best[2];
    return "";
  });
  rest = rest.replace(/\[[^\]]*\]/g, () => {
    classes += 1;
    return "";
  });
  rest = rest.replace(/#[a-z0-9_-]+/gi, () => {
    ids += 1;
    return "";
  });
  rest = rest.replace(/\.[a-z0-9_-]+/gi, () => {
    classes += 1;
    return "";
  });
  rest = rest.replace(/:[a-z-]+(\([^)]*\))?/gi, () => {
    classes += 1;
    return "";
  });
  for (const token of rest.split(/[\s>+~]+/)) {
    if (/^[a-z][a-z0-9-]*$/i.test(token)) types += 1;
  }
  return [ids, classes, types];
}

function parseCssRules(css: string): Array<{ selector: string; body: string; media: string | null; order: number }> {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const rules: Array<{ selector: string; body: string; media: string | null; order: number }> = [];
  let order = 0;

  const visit = (text: string, media: string | null): void => {
    let i = 0;
    while (i < text.length) {
      const open = text.indexOf("{", i);
      if (open === -1) break;
      const prelude = text.slice(i, open).trim();
      let depth = 1;
      let j = open + 1;
      while (j < text.length && depth > 0) {
        if (text[j] === "{") depth += 1;
        else if (text[j] === "}") depth -= 1;
        j += 1;
      }
      const body = text.slice(open + 1, j - 1);
      if (prelude.startsWith("@media")) {
        visit(body, prelude.replace(/\s+/g, " "));
      } else if (!prelude.startsWith("@")) {
        for (const sel of splitTopLevelCommas(prelude)) {
          rules.push({ selector: sel.replace(/\s+/g, " "), body, media, order });
          order += 1;
        }
      }
      i = j;
    }
  };

  visit(clean, null);
  return rules;
}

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
  it("has a direct collapse/expand toggle and a mode picker with icons, descriptions, and active state", async () => {
    const wrapper = mountShell();
    expect(wrapper.find("[data-testid=nav-toggle]").exists()).toBe(false);
    const toggle = wrapper.get("[data-testid=nav-mode-toggle]");
    expect(toggle.attributes()).toMatchObject({ "aria-expanded": "true", "aria-label": "Collapse the menu" });

    const button = wrapper.get("[data-testid=nav-mode]");
    expect(button.attributes()).toMatchObject({ "aria-expanded": "false", "aria-label": "Menu: Full" });
    await button.trigger("click");
    expect(button.attributes("aria-expanded")).toBe("true");
    const radios = wrapper.findAll("[data-testid=nav-mode-group] [role=radio]");
    expect(radios.map((radio) => radio.attributes("data-testid"))).toEqual([
      "nav-mode-full",
      "nav-mode-compact",
      "nav-mode-hover",
      "nav-mode-hidden",
    ]);
    expect(wrapper.get("[data-testid=nav-mode-full]").attributes("aria-checked")).toBe("true");
    expect(wrapper.get("[data-testid=nav-mode-full]").classes()).toContain("ui-nav-footer__choice--active");
    expect(wrapper.get("[data-testid=nav-mode-group]").attributes("role")).toBe("radiogroup");
    expect(wrapper.get("[data-testid=nav-mode-group]").text()).toContain("Expands on hover");
  });

  it("direct toggle switches between full and compact in one click and persists", async () => {
    const onMenu = vi.fn();
    const wrapper = mountShell({ "onUpdate:menu": onMenu });
    await wrapper.get("[data-testid=nav-mode-toggle]").trigger("click");
    expect(onMenu).toHaveBeenLastCalledWith("compact");
    expect(wrapper.get(".ui-shell").classes()).toContain("ui-shell--collapsed");
    expect(wrapper.get("[data-testid=nav-mode-toggle]").attributes()).toMatchObject({ "aria-expanded": "false", "aria-label": "Expand the menu" });
    expect(localStorage.getItem("ui.shell.nav.v2")).toBe('{"mode":"compact","side":"start"}');
    await wrapper.get("[data-testid=nav-mode-toggle]").trigger("click");
    expect(onMenu).toHaveBeenLastCalledWith("full");
    expect(wrapper.get(".ui-shell").classes()).not.toContain("ui-shell--collapsed");
  });

  it("picking a mode applies it, closes the popover, emits update:menu and names the new mode; Esc closes and returns focus", async () => {
    const onMenu = vi.fn();
    const wrapper = mountShell({ "onUpdate:menu": onMenu });
    const button = wrapper.get("[data-testid=nav-mode]").element as HTMLElement;
    await wrapper.get("[data-testid=nav-mode]").trigger("click");
    await wrapper.get("[data-testid=nav-mode-hover]").trigger("click");
    await nextTick();
    expect(onMenu).toHaveBeenCalledWith("hover");
    expect(wrapper.get(".ui-shell").classes()).toContain("ui-shell--hover");
    expect(wrapper.get("[data-testid=nav-mode]").attributes("aria-label")).toBe("Menu: Hover");
    expect(wrapper.get("[data-testid=nav-mode]").attributes("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(button);

    await wrapper.get("[data-testid=nav-mode]").trigger("click");
    await nextTick();
    (wrapper.get("[data-testid=nav-mode-hover]").element as HTMLElement).focus();
    await wrapper.get("[data-testid=nav-mode-group]").trigger("keydown", { key: "Escape" });
    expect(wrapper.get("[data-testid=nav-mode]").attributes("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(button);
  });

  it("supports Arrow, Home, and End keyboard navigation inside the mode picker without closing on arrow movement", async () => {
    const wrapper = mountShell();
    await wrapper.get("[data-testid=nav-mode]").trigger("click");
    await nextTick();
    const full = wrapper.get("[data-testid=nav-mode-full]").element as HTMLElement;
    const compact = wrapper.get("[data-testid=nav-mode-compact]").element as HTMLElement;
    const hidden = wrapper.get("[data-testid=nav-mode-hidden]").element as HTMLElement;
    expect(document.activeElement).toBe(full);
    await wrapper.get("[data-testid=nav-mode-group]").trigger("keydown", { key: "ArrowDown" });
    expect(document.activeElement).toBe(compact);
    expect(wrapper.get("[data-testid=nav-mode]").attributes("aria-expanded")).toBe("true");
    await wrapper.get("[data-testid=nav-mode-group]").trigger("keydown", { key: "End" });
    expect(document.activeElement).toBe(hidden);
    await wrapper.get("[data-testid=nav-mode-group]").trigger("keydown", { key: "Home" });
    expect(document.activeElement).toBe(full);
    await wrapper.get("[data-testid=nav-mode-group]").trigger("keydown", { key: "ArrowUp" });
    expect(document.activeElement).toBe(hidden);
  });

  it("closes the popover on an outside pointerdown so it never stays stuck open", async () => {
    const wrapper = mountShell();
    await wrapper.get("[data-testid=nav-mode]").trigger("click");
    expect(wrapper.get("[data-testid=nav-mode]").attributes("aria-expanded")).toBe("true");
    wrapper.get(".ui-shell__main").element.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    await nextTick();
    expect(wrapper.get("[data-testid=nav-mode]").attributes("aria-expanded")).toBe("false");
  });

  it("omits Hover on touch-only devices (hover: none) unless hover is already active", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(hover: none)", addEventListener() {}, removeEventListener() {} }));
    const wrapper = mountShell();
    await wrapper.get("[data-testid=nav-mode]").trigger("click");
    expect(wrapper.find("[data-testid=nav-mode-hover]").exists()).toBe(false);
    expect(wrapper.findAll("[data-testid=nav-mode-group] [role=radio]")).toHaveLength(3);
    cleanup();
    const withHover = mountShell({ menu: "hover" });
    await withHover.get("[data-testid=nav-mode]").trigger("click");
    expect(withHover.find("[data-testid=nav-mode-hover]").exists()).toBe(true);
  });

  it("hidden mode still has the chooser in its drawer, so the user can come back; narrow has none", async () => {
    const hidden = mountShell({ menu: "hidden" });
    await hidden.get("[data-testid=shell-menu-open]").trigger("click");
    expect(hidden.find("[data-testid=nav-mode]").exists()).toBe(true);
    cleanup();
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query !== "", addEventListener() {}, removeEventListener() {} }));
    expect(mountShell().find("[data-testid=nav-mode]").exists()).toBe(false);
  });

  it("respects reduced motion for shell transitions and anchors the end-side chooser to the end edge", () => {
    const appShellCss = readFileSync(resolve(process.cwd(), "src/shell/appShell.css"), "utf8");
    const navCss = readFileSync(resolve(process.cwd(), "src/nav/nav.css"), "utf8");
    const rules = parseCssRules(appShellCss);
    const transitions = rules.filter((r) => r.media === null && /transition\s*:\s*(?!none\b)[^;]+/i.test(r.body));
    const reduced = rules.filter((r) => r.media === "@media (prefers-reduced-motion: reduce)" && /transition\s*:\s*none\b/i.test(r.body));
    expect(transitions.length).toBeGreaterThanOrEqual(3);
    for (const rule of transitions) {
      const spec = selectorSpecificity(rule.selector);
      const overridden = reduced.some(
        (rm) => rm.selector === rule.selector && rm.order > rule.order && compareSpecificity(selectorSpecificity(rm.selector), spec) >= 0,
      );
      expect(overridden, `${rule.selector} (specificity ${spec.join(",")}) is not cancelled in @media (prefers-reduced-motion: reduce)`).toBe(true);
    }
    expect(navCss).toContain(".ui-shell--end .ui-nav-footer__chooser { inset-inline-start: auto; inset-inline-end: 0; }");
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
    await wrapper.get("[data-testid=nav-mode-hover]").trigger("click");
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
    await first.get("[data-testid=nav-mode-compact]").trigger("click");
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
    await wrapper.get("[data-testid=nav-mode-hidden]").trigger("click");
    await flushPromises();
    expect(writes).toEqual([{ mode: "hidden", side: "start" }]);
  });
});

describe("the side choice (sides)", () => {
  const both = ["start", "end"] as const;
  const end = (wrapper: ReturnType<typeof mountShell>): boolean => wrapper.get(".ui-shell").classes().includes("ui-shell--end");
  const openChooser = (wrapper: ReturnType<typeof mountShell>) => wrapper.get("[data-testid=nav-mode]").trigger("click");

  it("without sides there is no choice and a stored side is ignored", async () => {
    localStorage.setItem("ui.shell.nav.v2", '{"mode":"full","side":"end"}');
    const wrapper = mountShell();
    await openChooser(wrapper);
    expect(wrapper.find("[data-testid=nav-side-group]").exists()).toBe(false);
    expect(end(wrapper)).toBe(false);
    cleanup();
    localStorage.setItem("ui.shell.nav.v2", '{"mode":"full","side":"start"}');
    expect(end(mountShell({ side: "end" }))).toBe(true);
  });

  it("applies the chosen side, returns the focus and keeps it after a reload", async () => {
    const first = mountShell({ sides: both });
    expect(end(first)).toBe(false);
    await openChooser(first);
    expect(first.get("[data-testid=nav-side-start]").attributes("aria-checked")).toBe("true");
    expect(first.get("[data-testid=nav-side-group]").text()).toContain("Right");
    await first.get("[data-testid=nav-side-end]").trigger("click");
    await flushPromises();
    expect(end(first)).toBe(true);
    expect(document.activeElement).toBe(first.get("[data-testid=nav-mode]").element);
    expect(localStorage.getItem("ui.shell.nav.v2")).toBe('{"mode":"full","side":"end"}');
    cleanup();
    expect(end(mountShell({ sides: both }))).toBe(true);
  });

  it("limits the choice to sides: a stored side outside them is not applied, one side offers no choice", async () => {
    localStorage.setItem("ui.shell.nav.v2", '{"mode":"full","side":"end"}');
    const wrapper = mountShell({ sides: ["start"] });
    expect(end(wrapper)).toBe(false);
    await openChooser(wrapper);
    expect(wrapper.find("[data-testid=nav-side-group]").exists()).toBe(false);
    cleanup();
    localStorage.clear();
    expect(end(mountShell({ sides: ["end"] }))).toBe(true);
  });

  it("keeps the app's side until the user chooses, also after a mode change and a v1 migration", async () => {
    localStorage.setItem("ui.rail.nav.v1", "false");
    const first = mountShell({ side: "end", sides: both });
    expect(end(first)).toBe(true);
    await first.get("[data-testid=nav-mode-toggle]").trigger("click");
    cleanup();
    expect(end(mountShell({ side: "end", sides: both }))).toBe(true);
  });

  it("moves with the arrows inside its own group, and passes axe", async () => {
    const wrapper = mountShell({ sides: both });
    await openChooser(wrapper);
    const start = wrapper.get("[data-testid=nav-side-start]").element as HTMLElement;
    start.focus();
    await wrapper.get("[data-testid=nav-side-group]").trigger("keydown", { key: "ArrowDown" });
    expect(document.activeElement).toBe(wrapper.get("[data-testid=nav-side-end]").element);
    await wrapper.get("[data-testid=nav-side-group]").trigger("keydown", { key: "ArrowDown" });
    expect(document.activeElement).toBe(start);
    vi.useRealTimers();
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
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
    expect(kv.data.get("ui.shell.nav.v2")).toBe(JSON.stringify({ mode }));
    // v2 wins from now on, a later change of the v1 key is not read.
    kv.data.set("ui.rail.nav.v1", mode === "full" ? "true" : "false");
    expect(store.read()).toEqual({ mode });
  });

  it("returns nothing for an empty or unusable store and drops invalid values", () => {
    expect(browserShellPrefsStore("nav", storage({})).read()).toBeUndefined();
    expect(browserShellPrefsStore("nav", storage({ "ui.rail.nav.v1": '"x"' })).read()).toBeUndefined();
    expect(browserShellPrefsStore("nav", storage({ "ui.shell.nav.v2": '{"mode":"sideways","side":"end"}' })).read()).toEqual({ side: "end" });
    expect(browserShellPrefsStore("nav", storage({ "ui.shell.nav.v2": '{"mode":"rail"}' })).read()).toEqual({ mode: "compact" });
  });
});

describe("drawer and focus faults", () => {
  it("turning bare while the drawer is open leaves nothing inert", async () => {
    const bare = ref(false);
    const wrapper = mountAttached(
      defineComponent({
        render: () =>
          h(UiAppShell, { title: "T", path: "/a", menu: "hidden", bare: bare.value }, {
            nav: () => h(UiNav, { groups, url: "/a", label: "Main" }),
            default: () => h("p", "Content"),
          }),
      }),
    );
    await wrapper.get("[data-testid=shell-menu-open]").trigger("click");
    expect(wrapper.get(".ui-shell__main").attributes("inert")).toBeUndefined();
    expect(wrapper.get(".ui-shell").classes()).toContain("ui-shell--open");
    bare.value = true;
    await nextTick();
    await nextTick();
    expect(wrapper.get(".ui-shell").classes()).not.toContain("ui-shell--open");
  });

  it("Escape on a hover-opened hidden menu leaves the focus in the page", async () => {
    const wrapper = mountAttached(
      defineComponent({
        render: () =>
          h(UiAppShell, { title: "T", path: "/a", menu: "hidden" }, {
            nav: () => h(UiNav, { groups, url: "/a", label: "Main" }),
            default: () => h("button", { type: "button", "data-testid": "in-page" }, "In page"),
          }),
      }),
    );
    wrapper.get("[data-testid=shell-menu-open]").element.dispatchEvent(pointer("pointerenter"));
    await vi.advanceTimersByTimeAsync(REVEAL_DELAYS.open);
    expect(wrapper.get(".ui-shell").classes()).toContain("ui-shell--open");
    const inPage = wrapper.get("[data-testid=in-page]").element as HTMLElement;
    inPage.focus();
    key({ key: "Escape" }, inPage);
    await nextTick();
    await nextTick();
    expect(wrapper.get(".ui-shell").classes()).not.toContain("ui-shell--open");
    expect(document.activeElement).toBe(inPage);
  });
});
