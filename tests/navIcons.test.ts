// The menu draws icons from the definition, tints them by group and tells a developer about a forgotten one.
import axe from "axe-core";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { h } from "vue";

import { defineNav, NAV_COLORS, UiNav } from "../src";
import { contrastRatio } from "../src/theme/themeColors";
import { axeOptions, cleanup, mountAttached } from "./helpers";
import { paint, themeTokens } from "./tokenColors";
import type { Theme } from "./tokenColors";

const PATH = "M3 3h18v4H3z";
const GROUP_PATH = "M4 4h16v16H4z";

const groups = defineNav([
  {
    id: "work",
    label: "Work",
    icon: GROUP_PATH,
    color: "blue",
    items: [
      { id: "home", label: "Home", to: "/", icon: PATH, items: [{ id: "today", label: "Today", to: "/today", icon: PATH }] },
      { id: "lists", label: "Lists", to: "/lists", icon: PATH },
    ],
  },
  { id: "help", label: "Help", icon: GROUP_PATH, items: [{ id: "guide", label: "Guide", to: "/guide", icon: PATH }] },
]);
const bare = defineNav([{ id: "g", label: "G", items: [{ id: "a", label: "A", to: "/a" }, { id: "b", label: "B", to: "/b", icon: "users" }] }]);
const props = { groups, url: "/", label: "Main" };
const drawn = (root: Element, selector: string): (string | null | undefined)[] =>
  [...root.querySelectorAll(selector)].map((node) => node.querySelector(":scope > svg.ui-nav__icon path")?.getAttribute("d"));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("UiNav icons", () => {
  it("draws the definition's paths with no slot filled, children and group titles included", () => {
    const nav = mountAttached(UiNav, { props });
    expect(drawn(nav.element, ".ui-nav__link")).toEqual([PATH, PATH, PATH, PATH]);
    expect(drawn(nav.element, ".ui-nav__group-title")).toEqual([GROUP_PATH, GROUP_PATH]);
  });

  it("draws them in the icon rail, and passes axe there", async () => {
    const nav = mountAttached(UiNav, { props: { ...props, collapsed: true } });
    expect(drawn(nav.element, ".ui-nav__link")).toEqual([PATH, PATH, PATH]);
    expect(drawn(nav.element, ".ui-nav__group-mark")).toEqual([GROUP_PATH, GROUP_PATH]);
    expect((await axe.run(nav.element, axeOptions)).violations).toEqual([]);
  });

  it("names the group's colour on its section only", () => {
    const nav = mountAttached(UiNav, { props });
    expect([...nav.element.querySelectorAll(".ui-nav__group")].map((group) => group.getAttribute("data-color"))).toEqual(["blue", null]);
  });

  it("leaves the slot's own icon in place of the default", () => {
    const nav = mountAttached(UiNav, { props, slots: { icon: () => h("i", { class: "own" }) } });
    expect(nav.element.querySelectorAll(".ui-nav__link .own")).toHaveLength(4);
    expect(nav.element.querySelectorAll(".ui-nav__link svg")).toHaveLength(0);
  });

  it("warns once in development about entries without a path, and not when a slot draws", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const nav = mountAttached(UiNav, { props: { ...props, groups: bare } });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain("menu entries without an icon: a, b");
    expect(nav.element.querySelectorAll("svg.ui-nav__icon")).toHaveLength(0);
    warn.mockClear();
    mountAttached(UiNav, { props: { ...props, groups: bare }, slots: { icon: () => h("i") } });
    mountAttached(UiNav, { props });
    expect(warn).not.toHaveBeenCalled();
  });
});

const read = (path: string): string => readFileSync(resolve(process.cwd(), path), "utf8");
const navCss = read("src/nav/nav.css");
/** `color-mix(in srgb, over share, transparent)` painted on `under`: the hover and current tint of a row. */
function tinted(under: string, over: string, share: number): string {
  const channel = (colour: string, at: number): number => Number.parseInt(colour.slice(at, at + 2), 16);
  return `#${[1, 3, 5].map((at) => Math.round(channel(under, at) * (1 - share) + channel(over, at) * share).toString(16).padStart(2, "0")).join("")}`;
}

describe.each(["light", "dark"] as const)("menu group colours in the %s theme", (theme: Theme) => {
  const tokens = themeTokens(read("src/tokens.css"), theme);
  const role = (name: string): string => paint(`var(--ui-${name})`, tokens, theme);

  it.each(NAV_COLORS)("%s is 3:1 or better on every menu background, the current row's tint included", (name) => {
    const pair = new RegExp(`--ui-nav-color-${name}: light-dark\\((#[0-9a-f]{6}), (#[0-9a-f]{6})\\);`).exec(navCss);
    const colour = pair?.[theme === "light" ? 1 : 2] ?? "";
    expect(colour).toMatch(/^#/);
    expect(navCss).toContain(`.ui-nav__group[data-color="${name}"] { --ui-nav-icon-color: var(--ui-nav-color-${name}); }`);
    for (const background of ["paper", "surface", "surface-sunken"].map(role)) {
      for (const share of [0, 0.14]) expect(contrastRatio(colour, tinted(background, role("ink"), share))).toBeGreaterThanOrEqual(3);
    }
  });
});
