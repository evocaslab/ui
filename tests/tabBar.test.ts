// UiTabBar (items, active id, raised action, 44 px targets, safe-area padding) and its place in UiAppShell below the breakpoint.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";

import { UiAppShell, UiTabBar } from "../src";
import { cleanup, mountAttached } from "./helpers";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const items = [
  { id: "home", label: "Home", to: "/" },
  { id: "pantry", label: "Pantry", to: "/pantry", badge: 2, badgeLabel: "2 low" },
  { id: "tasks", label: "Tasks", to: "/tasks" },
  { id: "more", label: "More", to: "/more" },
];
const bar = (props: Record<string, unknown> = {}) => mountAttached(UiTabBar, { props: { items, label: "Main", active: "pantry", ...props } });

describe("UiTabBar", () => {
  it("renders the items as links and marks only the active id as current", () => {
    const wrapper = bar();
    expect(wrapper.element.matches("nav[aria-label=Main]")).toBe(true);
    const links = wrapper.findAll("a");
    expect(links.map((link) => link.text())).toEqual(["Home", "Pantry22 low", "Tasks", "More"]);
    expect(links.map((link) => link.attributes("aria-current"))).toEqual([undefined, "page", undefined, undefined]);
  });

  it("emits navigate on a plain click and leaves a modified click to the browser", async () => {
    const wrapper = bar();
    await wrapper.findAll("a")[2]?.trigger("click");
    await wrapper.findAll("a")[3]?.trigger("click", { ctrlKey: true });
    expect(wrapper.emitted("navigate")).toEqual([[items[2]]]);
  });

  it("puts a raised action with its own name between the items and emits action", async () => {
    const wrapper = bar({ action: { label: "Add to this page" } });
    const button = wrapper.get("[data-testid=tabbar-action]");
    expect(button.attributes("aria-label")).toBe("Add to this page");
    const order = wrapper.findAll("li").map((li) => (li.classes("ui-tabbar__action-cell") ? "+" : li.text()[0]));
    expect(order).toEqual(["H", "P", "+", "T", "M"]);
    await button.trigger("click");
    expect(wrapper.emitted("action")).toHaveLength(1);
    expect(wrapper.findAll("[data-testid=tabbar-action]")).toHaveLength(1);
  });

  it("has no action button unless asked", () => {
    expect(bar().find("[data-testid=tabbar-action]").exists()).toBe(false);
  });

  it("keeps the targets at 44 px and pads the bottom for the safe area", () => {
    const css = readFileSync(resolve(process.cwd(), "src/nav/tabbar.css"), "utf8");
    expect(/\.ui-tabbar__link \{([^}]*)\}/.exec(css)?.[1]).toMatch(/min-height: (4[4-9]|[5-9]\d)px/);
    expect(/\.ui-tabbar__link \{([^}]*)\}/.exec(css)?.[1]).toContain("min-width: 44px");
    expect(/\.ui-tabbar \.ui-tabbar__action \{([^}]*)\}/.exec(css)?.[1]).toMatch(/width: 56px; height: 56px/);
    expect(/\.ui-tabbar \{([^}]*)\}/.exec(css)?.[1]).toContain("env(safe-area-inset-bottom");
  });

  it("is in the tab order, in source order, with the action reachable by keyboard", () => {
    const wrapper = bar({ action: { label: "Add" } });
    const names = wrapper.findAll("a, button").map((el) => el.attributes("aria-label") ?? el.text());
    expect(names).toEqual(["Home", "Pantry22 low", "Add", "Tasks", "More"]);
    for (const el of wrapper.findAll("a, button")) expect(el.attributes("tabindex")).toBeUndefined();
  });

  it("passes axe", async () => {
    const wrapper = bar({ action: { label: "Add" } });
    expect((await axe.run(wrapper.element)).violations).toEqual([]);
  });
});

describe("UiAppShell tabbar slot", () => {
  function shell(narrow: boolean, props: Record<string, unknown> = {}) {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: narrow && query.startsWith("(max-width"), addEventListener() {}, removeEventListener() {} }));
    return mountAttached(
      defineComponent({
        render: () =>
          h(UiAppShell, { title: "T", ...props }, { tabbar: () => h(UiTabBar, { items, label: "Tabs", active: "home" }), default: () => h("p", "Content") }),
      }),
    );
  }

  it("shows the bar below the breakpoint only", () => {
    expect(shell(true).find("[data-testid=shell-tabbar] nav[aria-label=Tabs]").exists()).toBe(true);
    cleanup();
    expect(shell(false).find("[data-testid=shell-tabbar]").exists()).toBe(false);
  });

  it("never shows it on a bare shell", () => {
    expect(shell(true, { bare: true }).find("[data-testid=shell-tabbar]").exists()).toBe(false);
  });
});
