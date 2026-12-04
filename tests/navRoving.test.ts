import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick, ref } from "vue";

import { defineNav, UiAppShell, UiNav } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false && query !== "", addEventListener() {}, removeEventListener() {} }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const groups = defineNav([
  {
    id: "work",
    label: "Work",
    items: [
      { id: "home", label: "Home", to: "/", exact: true },
      {
        id: "lists",
        label: "Lists",
        to: "/lists",
        items: [
          { id: "open", label: "Open lists", to: "/lists/open" },
          { id: "mine", label: "My lists", to: "/lists/mine" },
        ],
      },
      { id: "reports", label: "Reports", to: "/reports" },
    ],
  },
  { id: "admin", label: "Admin", items: [{ id: "users", label: "Users", to: "/users" }] },
]);
const props = { groups, url: "/reports", label: "Main" };

const key = (name: string) => ({ key: name });
function nav(url = "/reports") {
  const wrapper = mountAttached(UiNav, { props: { ...props, url } });
  const link = (label: string) => {
    const found = wrapper.findAll("a").find((a) => a.text().startsWith(label));
    if (found === undefined) throw new Error(`no link ${label}`);
    return found;
  };
  const focus = (label: string) => (link(label).element as HTMLElement).focus();
  return { wrapper, link, focus };
}
const focused = () => document.activeElement?.textContent?.trim() ?? "";

describe("UiNav roving focus", () => {
  it("is one Tab stop: the current entry, else the first; the rest is tabindex -1", () => {
    const { wrapper } = nav();
    const stops = [...wrapper.element.querySelectorAll<HTMLElement>("a, button")].filter((node) => node.tabIndex === 0);
    expect(stops.map((node) => node.textContent?.trim())).toEqual(["Reports"]);
    cleanup();
    const other = nav("/nowhere");
    const first = [...other.wrapper.element.querySelectorAll<HTMLElement>("a, button")].filter((node) => node.tabIndex === 0);
    expect(first.map((node) => node.textContent?.trim())).toEqual(["Work"]);
  });

  it("moves the Tab stop to the item that took focus", async () => {
    const { wrapper, focus, link } = nav();
    focus("Home");
    await nextTick();
    expect(link("Home").element.tabIndex).toBe(0);
    expect(link("Reports").element.tabIndex).toBe(-1);
    expect(wrapper.findAll("a, button").filter((node) => node.element.tabIndex === 0)).toHaveLength(1);
  });

  it("Up, Down, Home and End move between links and group buttons", async () => {
    const { wrapper, focus } = nav();
    focus("Home");
    await wrapper.get("nav").trigger("keydown", key("ArrowDown"));
    expect(focused()).toBe("Lists");
    await wrapper.get("nav").trigger("keydown", key("ArrowUp"));
    expect(focused()).toBe("Home");
    await wrapper.get("nav").trigger("keydown", key("ArrowUp"));
    expect(focused()).toBe("Work");
    await wrapper.get("nav").trigger("keydown", key("End"));
    expect(focused()).toBe("Users");
    await wrapper.get("nav").trigger("keydown", key("Home"));
    expect(focused()).toBe("Work");
  });

  it("Right opens a closed entry and stays, then moves into it; Left goes back to the parent, then closes it", async () => {
    const { wrapper, focus, link } = nav();
    const toggle = () => wrapper.get(".ui-nav__toggle");
    focus("Lists");
    await wrapper.get("nav").trigger("keydown", key("ArrowRight"));
    expect(toggle().attributes("aria-expanded")).toBe("true");
    expect(focused()).toBe("Lists");
    await wrapper.get("nav").trigger("keydown", key("ArrowRight"));
    expect(focused()).toBe("Open lists");
    await wrapper.get("nav").trigger("keydown", key("ArrowLeft"));
    expect(document.activeElement).toBe(link("Lists").element);
    await wrapper.get("nav").trigger("keydown", key("ArrowLeft"));
    expect(toggle().attributes("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(link("Lists").element);
  });

  it("Right and Left open and close a group; Left on an entry goes to its group button", async () => {
    const { wrapper, focus, link } = nav();
    const trigger = wrapper.findAll(".ui-collapsible__trigger")[0];
    (trigger?.element as HTMLElement).focus();
    await wrapper.get("nav").trigger("keydown", key("ArrowLeft"));
    expect(trigger?.attributes("aria-expanded")).toBe("false");
    await wrapper.get("nav").trigger("keydown", key("ArrowRight"));
    expect(trigger?.attributes("aria-expanded")).toBe("true");
    await wrapper.get("nav").trigger("keydown", key("ArrowRight"));
    expect(focused()).toBe("Home");
    await wrapper.get("nav").trigger("keydown", key("ArrowLeft"));
    expect(document.activeElement).toBe(trigger?.element);
    focus("Reports");
    await wrapper.get("nav").trigger("keydown", key("ArrowLeft"));
    expect(document.activeElement).toBe(trigger?.element);
    expect(link("Reports").exists()).toBe(true);
  });

  it("jumps to the next entry that starts with the typed letters", async () => {
    vi.useFakeTimers();
    const { wrapper, focus } = nav();
    focus("Home");
    await wrapper.get("nav").trigger("keydown", key("u"));
    expect(focused()).toBe("Users");
    await wrapper.get("nav").trigger("keydown", key("r"));
    expect(focused()).toBe("Users"); // "ur" matches nothing: stays
    vi.advanceTimersByTime(700);
    await wrapper.get("nav").trigger("keydown", key("r"));
    expect(focused()).toBe("Reports");
    vi.advanceTimersByTime(700);
    await wrapper.get("nav").trigger("keydown", key("h"));
    expect(focused()).toBe("Home"); // wraps
  });

  it("leaves modified keys and Enter to the browser", async () => {
    const { wrapper, focus } = nav();
    focus("Home");
    await wrapper.get("nav").trigger("keydown", { key: "u", ctrlKey: true });
    await wrapper.get("nav").trigger("keydown", key("Enter"));
    expect(focused()).toBe("Home");
  });

  it("has no axe violations", async () => {
    nav();
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });
});

describe("skip links", () => {
  function shell(narrow: boolean, extra: Record<string, unknown> = {}) {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: narrow && query.startsWith("(max-width"), addEventListener() {}, removeEventListener() {} }));
    return mountAttached(
      defineComponent({
        setup() {
          const path = ref("/reports");
          return () =>
            h(UiAppShell, { title: "T", path: path.value, search: true, searchKeys: "Ctrl K", ...extra }, {
              nav: ({ collapsed }: { collapsed: boolean }) => h(UiNav, { groups, url: path.value, label: "Main", collapsed }),
              default: () => h("p", "Content"),
            });
        },
      }),
    );
  }

  it("has Skip to content then Skip to menu first, and the menu is a plain div around the nav", () => {
    const wrapper = shell(false);
    const skips = [...wrapper.element.querySelectorAll("a.ui-shell__skip")];
    expect(skips.map((a) => a.textContent)).toEqual(["Skip to content", "Skip to menu"]);
    expect(wrapper.element.querySelector(".ui-shell__rail")?.tagName).toBe("DIV");
    expect(wrapper.element.querySelector("aside")).toBeNull();
  });

  it("Skip to content focuses main; Skip to menu focuses the current entry", async () => {
    const wrapper = shell(false);
    await wrapper.findAll("a.ui-shell__skip")[0]?.trigger("click");
    expect(document.activeElement?.id).toBe("main");
    await wrapper.get("[data-testid=shell-skip-menu]").trigger("click");
    await nextTick();
    expect(document.activeElement?.getAttribute("aria-current")).toBe("page");
  });

  it("Skip to menu opens the closed drawer when narrow and lands on the current entry", async () => {
    const wrapper = shell(true);
    await wrapper.get("[data-testid=shell-skip-menu]").trigger("click");
    await nextTick();
    await nextTick();
    expect(wrapper.get(".ui-shell__rail").attributes("inert")).toBeUndefined();
    expect(document.activeElement?.getAttribute("aria-current")).toBe("page");
  });

  it("the bare shell has only Skip to content", () => {
    const wrapper = shell(false, { bare: true });
    expect(wrapper.findAll("a.ui-shell__skip")).toHaveLength(1);
  });

  it("the search button announces its shortcut", () => {
    expect(shell(false).get("[data-testid=shell-search]").attributes("aria-keyshortcuts")).toBe("Control+K");
  });
});
