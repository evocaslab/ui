// Shell v2 slice 1 (B-261204-shell-bands-and-side): the three width bands, the tablet icon rail with its hover overlay,
// `side="end"`, the `breakpoint` alias, and the tab bar built from the menu definition.
import axe from "axe-core";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick } from "vue";

import { defineNav, navTabs, UiAppShell, UiNav } from "../src";
import { MAX_TABS } from "../src/nav/navDefinition";
import { REVEAL_DELAYS } from "../src/shell/navReveal";
import { resolveBand, resolveEdges } from "../src/shell/useBand";
import { axeOptions, cleanup, mountAttached } from "./helpers";

const groups = defineNav([
  {
    id: "g",
    label: "Work",
    items: [
      { id: "home", label: "Home", to: "/", tabbar: true },
      { id: "a", label: "Alpha", to: "/a", tabbar: true, badge: 3, badgeLabel: "3 unread" },
      { id: "b", label: "Beta", to: "/b" },
    ],
  },
]);

/** A window `width` px wide: `(max-width: Npx)` matches when the width is at most N. */
function stubWidth(width: number): void {
  vi.stubGlobal("matchMedia", (query: string) => {
    const max = /max-width:\s*([\d.]+)px/.exec(query)?.[1];
    return { matches: max !== undefined && width <= Number(max), addEventListener() {}, removeEventListener() {} };
  });
}
const pointer = (type: string): Event => Object.assign(new Event(type, { bubbles: false }), { pointerType: "mouse" });

function shell(width: number, props: Record<string, unknown> = {}) {
  stubWidth(width);
  return mountAttached(
    defineComponent({
      render: () =>
        h(UiAppShell, { title: "T", path: "/a", ...props }, {
          brand: () => h("span", "Brand"),
          nav: ({ collapsed }: { collapsed: boolean }) => h(UiNav, { groups, url: "/a", label: "Main", collapsed }),
          default: () => h("p", "Content"),
        }),
    }),
  );
}

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the signed-out frame (`bare`) keeps no column for a menu it does not draw", () => {
  it.each([700, 980])("on a tablet, %i px wide", (width) => {
    const frame = shell(width, { bare: true }).get(".ui-shell");
    expect(frame.classes()).toContain("ui-shell--tablet");
    expect(frame.classes()).not.toContain("ui-shell--collapsed");
    expect(frame.classes()).not.toContain("ui-shell--hover");
  });

  it.each(["compact", "hover"])("on a desktop where the menu was left in the %s mode", (menu) => {
    expect(shell(1300, { menu }).get(".ui-shell").classes()).toContain("ui-shell--collapsed");
    expect(shell(1300, { menu, bare: true }).get(".ui-shell").classes()).not.toContain("ui-shell--collapsed");
  });
});

describe("band resolution", () => {
  const edges = resolveEdges(undefined);
  it.each([
    [599, "phone"],
    [600, "tablet"],
    [1023, "tablet"],
    [1024, "desktop"],
  ] as const)("a window %i px wide is %s", (width, band) => {
    expect(resolveBand(width, edges)).toBe(band);
  });

  it("takes bands over the breakpoint alias over the defaults, and drops the tablet band when it would pass the desktop edge", () => {
    expect(resolveEdges(undefined)).toEqual({ tablet: 600, desktop: 1024 });
    expect(resolveEdges(undefined, 768)).toEqual({ tablet: 600, desktop: 768 });
    expect(resolveEdges({ tablet: 500, desktop: 900 }, 768)).toEqual({ tablet: 500, desktop: 900 });
    expect(resolveEdges({ tablet: 800 }, 700)).toEqual({ tablet: 700, desktop: 700 });
  });

  it.each([
    [599, "ui-shell--narrow"],
    [600, "ui-shell--tablet"],
    [1023, "ui-shell--tablet"],
  ])("the mounted shell at %i px has %s", (width, className) => {
    const classes = shell(width).get(".ui-shell").classes();
    expect(classes).toContain(className);
  });

  it("is the wide layout from 1024 px, with neither the phone nor the tablet class", () => {
    const wrapper = shell(1024);
    expect(wrapper.get(".ui-shell").classes()).not.toEqual(expect.arrayContaining(["ui-shell--narrow"]));
    expect(wrapper.get(".ui-shell").classes()).not.toContain("ui-shell--tablet");
    expect(wrapper.find("[data-testid=shell-menu-open]").exists()).toBe(false);
  });

  it("honours the breakpoint alias and the bands prop", () => {
    expect(shell(700, { breakpoint: 768 }).get(".ui-shell").classes()).toContain("ui-shell--tablet");
    cleanup();
    expect(shell(800, { breakpoint: 768 }).get(".ui-shell").classes()).not.toContain("ui-shell--tablet");
    cleanup();
    expect(shell(800, { bands: { desktop: 900 } }).get(".ui-shell").classes()).toContain("ui-shell--tablet");
    cleanup();
    expect(shell(450, { bands: { tablet: 400 } }).get(".ui-shell").classes()).toContain("ui-shell--tablet");
  });
});

describe("tablet band", () => {
  it("shows the hover icon rail in the page, with no menu button and no pin", () => {
    const wrapper = shell(768);
    expect(wrapper.get(".ui-shell").classes()).toEqual(expect.arrayContaining(["ui-shell--tablet", "ui-shell--collapsed", "ui-shell--hover"]));
    expect(wrapper.get(".ui-nav").classes()).toContain("ui-nav--collapsed");
    expect(wrapper.find("[data-testid=shell-menu-open]").exists()).toBe(false);
    expect(wrapper.find("[data-testid=shell-pin]").exists()).toBe(false);
    expect(wrapper.get(".ui-shell__rail").attributes("inert")).toBeUndefined();
  });

  it("ignores the saved mode: the full menu is still the icon rail on a tablet, and full again on a desktop", () => {
    expect(shell(768, { menu: "full" }).get(".ui-nav").classes()).toContain("ui-nav--collapsed");
    cleanup();
    expect(shell(1280, { menu: "full" }).get(".ui-nav").classes()).not.toContain("ui-nav--collapsed");
  });

  it("widens over the page after the open delay on hover and closes after the close delay, without pushing the grid", async () => {
    const wrapper = shell(768);
    const rail = wrapper.get(".ui-shell__rail").element;
    rail.dispatchEvent(pointer("pointerenter"));
    await vi.advanceTimersByTimeAsync(REVEAL_DELAYS.open - 1);
    expect(wrapper.get(".ui-shell").classes()).not.toContain("ui-shell--peek");
    await vi.advanceTimersByTimeAsync(1);
    const classes = wrapper.get(".ui-shell").classes();
    expect(classes).toContain("ui-shell--peek");
    expect(classes).toContain("ui-shell--collapsed"); // the grid column stays the narrow one
    expect(wrapper.get(".ui-nav").classes()).not.toContain("ui-nav--collapsed"); // the entries show their labels
    expect(wrapper.get(".ui-shell__main").attributes("inert")).toBeUndefined(); // not modal
    rail.dispatchEvent(pointer("pointerleave"));
    await vi.advanceTimersByTimeAsync(REVEAL_DELAYS.close);
    expect(wrapper.get(".ui-shell").classes()).not.toContain("ui-shell--peek");
    expect(wrapper.get(".ui-nav").classes()).toContain("ui-nav--collapsed");
  });

  it("opens on keyboard focus in the rail and closes on Escape", async () => {
    const wrapper = shell(768);
    const link = wrapper.get(".ui-shell__rail a").element as HTMLElement;
    link.focus();
    await nextTick();
    expect(wrapper.get(".ui-shell").classes()).toContain("ui-shell--peek");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await nextTick();
    expect(wrapper.get(".ui-shell").classes()).not.toContain("ui-shell--peek");
  });

  it("passes axe closed and open", async () => {
    vi.useRealTimers(); // axe schedules its own timers
    const wrapper = shell(768);
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
    (wrapper.get(".ui-shell__rail a").element as HTMLElement).focus();
    await nextTick();
    expect(wrapper.get(".ui-shell").classes()).toContain("ui-shell--peek");
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });

  it("keeps the phone drawer under 600 px and leaves a hidden menu a drawer on a tablet", () => {
    const phone = shell(599);
    expect(phone.get(".ui-shell").classes()).toContain("ui-shell--drawer");
    cleanup();
    const hidden = shell(768, { menu: "hidden" });
    expect(hidden.get(".ui-shell").classes()).toEqual(expect.arrayContaining(["ui-shell--drawer", "ui-shell--hidden"]));
    expect(hidden.get(".ui-shell").classes()).not.toContain("ui-shell--hover");
  });
});

describe("side", () => {
  const order = (wrapper: ReturnType<typeof shell>): string[] =>
    [...wrapper.get(".ui-shell").element.children].map((node) => node.className.split(" ")[0] ?? "");

  it("end mirrors the menu with a class and leaves the DOM order alone", () => {
    const start = shell(1280);
    const startOrder = order(start);
    expect(start.get(".ui-shell").classes()).not.toContain("ui-shell--end");
    cleanup();
    const end = shell(1280, { side: "end" });
    expect(end.get(".ui-shell").classes()).toContain("ui-shell--end");
    expect(order(end)).toEqual(startOrder);
    expect(startOrder.indexOf("ui-shell__nav")).toBeLessThan(startOrder.indexOf("ui-shell__main"));
  });

  it("is written with logical properties only: no physical left or right in the shell stylesheet", () => {
    const css = readFileSync(resolve(process.cwd(), "src/shell/appShell.css"), "utf8");
    expect(css).toMatch(/\.ui-shell--end \{ --ui-shell-slide: 1; \}/);
    expect(css).not.toMatch(/(^|[\s;{])(left|right|margin-left|margin-right|padding-left|padding-right|border-left|border-right):/m);
    expect(css).not.toMatch(/inset: 0 auto 0 0/);
  });
});

describe("tab bar from the definition", () => {
  it("navTabs takes the entries with tabbar: true, in order, with their counts", () => {
    expect(navTabs(groups)).toEqual([
      { id: "home", label: "Home", to: "/" },
      { id: "a", label: "Alpha", to: "/a", badge: 3, badgeLabel: "3 unread" },
    ]);
  });

  it("keeps the first five and warns in dev about the rest", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const many = defineNav([{ id: "g", label: "G", items: Array.from({ length: 7 }, (_, index) => ({ id: `i${index}`, label: `L${index}`, to: `/${index}`, tabbar: true })) }]);
    expect(navTabs(many)).toHaveLength(MAX_TABS);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });

  it("UiAppShell renders it from `tabs` on a phone only, marks the current tab and passes clicks on", async () => {
    vi.useRealTimers(); // axe schedules its own timers
    const wrapper = shell(390, { tabs: navTabs(groups), tabActive: "a" });
    const bar = wrapper.get("[data-testid=shell-tabbar] nav");
    expect(bar.attributes("aria-label")).toBe("Sections");
    expect(bar.findAll("a").map((link) => link.text())).toEqual(expect.arrayContaining(["Home", "Alpha33 unread"])); // the visible 3, then the hidden "3 unread"
    expect(bar.get("[aria-current=page]").text()).toContain("Alpha");
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
    cleanup();
    expect(shell(768, { tabs: navTabs(groups) }).find("[data-testid=shell-tabbar]").exists()).toBe(false);
    cleanup();
    expect(shell(390, { tabs: [] }).find("[data-testid=shell-tabbar]").exists()).toBe(false);
  });
});
