import axe from "axe-core";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick, ref } from "vue";

import { activeNavGroupId, activeNavId, defineNav, UiNav, UiNavDrawer, visibleNav } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const groups = defineNav([
  {
    id: "work",
    label: "Work",
    items: [
      { id: "home", label: "Home", to: "/", exact: true },
      { id: "lists", label: "Lists", to: "/lists", badge: 3, badgeLabel: "3 unread", activeFor: ["/archive/*", "/repos/:id/files"] },
      { id: "archive", label: "Archive lists", to: "/lists/archive" },
    ],
  },
  { id: "admin", label: "Admin", items: [{ id: "users", label: "Users", to: "/users", permission: "users:read" }] },
]);

describe("active entry", () => {
  it.each([
    ["/", "home"],
    ["/lists", "lists"],
    ["/lists?status=open", "lists"],
    ["/lists/42/edit", "lists"],
    ["/lists/42/edit?tab=a#top", "lists"],
    ["/lists/archive/2020", "archive"],
    ["/archive/2020", "lists"],
    ["/repos/7/files", "lists"],
    ["/users", "users"],
  ])("%s -> %s", (url, id) => {
    expect(activeNavId(groups, url)).toBe(id);
  });

  it("is none for an unknown page, and the root does not swallow every page", () => {
    expect(activeNavId(groups, "/nowhere")).toBeUndefined();
    expect(activeNavId(groups, "/listsx")).toBeUndefined();
  });

  it("exact matches only the path itself", () => {
    const exact = defineNav([{ id: "g", label: "G", items: [{ id: "a", label: "A", to: "/a", exact: true }] }]);
    expect(activeNavId(exact, "/a?x=1")).toBe("a");
    expect(activeNavId(exact, "/a/b")).toBeUndefined();
  });

  it("finds the group of the current entry", () => {
    expect(activeNavGroupId(groups, "/users")).toBe("admin");
  });
});

describe("visibleNav", () => {
  it("hides refused entries and empty groups", () => {
    expect(visibleNav(groups, () => false).map((g) => g.id)).toEqual(["work"]);
    expect(visibleNav(groups).map((g) => g.id)).toEqual(["work", "admin"]);
  });
});

describe("UiNav", () => {
  const props = { groups, url: "/lists/42/edit?tab=a", label: "Main", can: () => true };

  it("marks only the current entry with aria-current and says the badge label", async () => {
    const nav = mountAttached(UiNav, { props });
    const current = nav.findAll("[aria-current=page]");
    expect(current).toHaveLength(1);
    expect(current[0]?.text()).toContain("Lists");
    expect(nav.text()).toContain("3 unread");
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });

  it("emits navigate on a plain click only", async () => {
    const nav = mountAttached(UiNav, { props });
    const link = nav.findAll("a").find((a) => a.text().includes("Home"));
    await link?.trigger("click", { ctrlKey: true });
    expect(nav.emitted("navigate")).toBeUndefined();
    await link?.trigger("click");
    expect(nav.emitted("navigate")?.[0]).toEqual([groups[0]?.items[0]]);
  });

  it("hides what the user may not see", () => {
    const nav = mountAttached(UiNav, { props: { ...props, can: () => false } });
    expect(nav.text()).not.toContain("Users");
  });

  it("collapses to an icon rail with tooltips and labels kept", async () => {
    const nav = mountAttached(UiNav, { props: { ...props, collapsed: true } });
    expect(nav.classes()).toContain("ui-nav--collapsed");
    expect(nav.find("a").attributes("title")).toBe("Home");
    expect(nav.text()).toContain("Home");
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });

  it("moves focus with the arrow keys", async () => {
    const nav = mountAttached(UiNav, { props });
    const links = nav.findAll("a");
    (links[0]?.element as HTMLElement).focus(); // as: a DOMWrapper element is typed Element
    await links[0]?.trigger("keydown", { key: "ArrowDown" });
    expect(document.activeElement).toBe(links[1]?.element);
    await links[1]?.trigger("keydown", { key: "End" });
    expect(document.activeElement).toBe(links.at(-1)?.element);
  });

  it("opens the group of the current entry", () => {
    const nav = mountAttached(UiNav, { props: { ...props, url: "/users" } });
    expect(nav.findAll("button[aria-expanded=true]").length).toBeGreaterThan(0);
  });
});

describe("UiNavDrawer", () => {
  function host() {
    const open = ref(false);
    const Host = defineComponent({
      setup: () => () =>
        h(UiNavDrawer, { closeLabel: "Close menu", modelValue: open.value, "onUpdate:modelValue": (value: boolean) => (open.value = value) }, () => h("a", { href: "/x" }, "X")),
    });
    return { open, wrapper: mountAttached(Host) };
  }

  it("closes on Esc and returns focus to the opener", async () => {
    const opener = document.createElement("button");
    document.body.append(opener);
    opener.focus();
    const { open, wrapper } = host();
    open.value = true;
    await nextTick();
    await nextTick();
    expect(document.activeElement?.textContent).toBe("X");
    await wrapper.find(".ui-nav-drawer").trigger("keydown", { key: "Escape" });
    expect(open.value).toBe(false);
    await nextTick();
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });

  it("on a phone makes the rest of the page inert while open, so Tab stays in the drawer, and gives it back on close", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.startsWith("(max-width"), addEventListener() {}, removeEventListener() {} }));
    const page = document.createElement("main");
    page.innerHTML = '<button type="button">Page</button>';
    document.body.append(page);
    const { open, wrapper } = host();
    const already = document.createElement("div");
    already.setAttribute("inert", "");
    document.body.append(already);
    open.value = true;
    await nextTick();
    await nextTick();
    expect(page.hasAttribute("inert")).toBe(true);
    expect(wrapper.element.closest("[inert]")).toBeNull();
    const stops = [...document.querySelectorAll("a[href], button")].filter((element) => element.getAttribute("tabindex") !== "-1" && element.closest("[inert]") === null);
    expect(stops.map((element) => element.textContent)).toEqual(["X"]);
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
    open.value = false;
    await nextTick();
    await nextTick();
    expect(page.hasAttribute("inert")).toBe(false);
    expect(already.hasAttribute("inert")).toBe(true);
  });

  it("on a wide screen leaves the page usable while open", async () => {
    const page = document.createElement("main");
    document.body.append(page);
    const { open } = host();
    open.value = true;
    await nextTick();
    await nextTick();
    expect(page.hasAttribute("inert")).toBe(false);
  });

  it("closes from the scrim", async () => {
    const { open, wrapper } = host();
    open.value = true;
    await nextTick();
    await wrapper.find("button[aria-label='Close menu']").trigger("click");
    expect(open.value).toBe(false);
  });
});

describe("section headers and rail dividers", () => {
  const props = { groups, url: "/lists/42/edit?tab=a", label: "Main", can: () => true };
  const css = () => readFileSync(resolve(process.cwd(), "src/nav/nav.css"), "utf8");

  it("expanded: each section has a heading button, not a link, with no label on the section", () => {
    const nav = mountAttached(UiNav, { props });
    const sections = nav.findAll("section.ui-nav__group");
    expect(sections).toHaveLength(2);
    expect(sections[0]?.attributes("aria-label")).toBeUndefined();
    const heads = nav.findAll("h2 button.ui-collapsible__trigger");
    expect(heads.map((head) => head.text())).toEqual(["Work", "Admin"]);
  });

  it("styles headers muted, small and uppercase with a divider between sections, from tokens", () => {
    const text = css();
    const trigger = /\.ui-nav__group \.ui-collapsible \.ui-collapsible__trigger \{([^}]*)\}/.exec(text)?.[1] ?? "";
    expect(trigger).toContain("text-transform: uppercase");
    expect(trigger).toContain("letter-spacing");
    expect(trigger).toMatch(/font-size: 0\.75rem/);
    expect(trigger).toContain("var(--ui-muted");
    expect(text).toMatch(/\.ui-nav__group \+ \.ui-nav__group \{[^}]*border-block-start: 1px solid var\(--ui-nav-divider/);
    expect(text).toContain(".ui-collapsible__trigger:hover { color: inherit; }");
  });

  it("rail: a divider between sections and the section name kept as its label", async () => {
    const nav = mountAttached(UiNav, { props: { ...props, collapsed: true } });
    const sections = nav.findAll("section.ui-nav__group");
    expect(sections.map((section) => section.attributes("aria-label"))).toEqual(["Work, 3 new inside", "Admin"]);
    expect(css()).toMatch(/\.ui-nav--collapsed \.ui-nav__group \+ \.ui-nav__group \{[^}]*padding-block-start/);
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });

  it("uses no raw colour in the new rules", () => {
    const block = css().split("/* Section headers")[1]?.split(".ui-nav__sr")[0] ?? "";
    expect(block).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i);
  });

  it("colours the current entry with the primary role and keeps icons, badges and hover readable", () => {
    const text = css();
    const current = /\.ui-nav__link\[aria-current="page"\] \{([^}]*)\}/.exec(text)?.[1] ?? "";
    expect(current).toContain("background: var(--ui-primary");
    expect(current).toContain("color: var(--ui-on-primary");
    expect(text).toContain('.ui-nav__link[aria-current="page"]:hover { background: var(--ui-primary');
    expect(text).toContain('.ui-nav__link[aria-current="page"]:focus-visible { outline: var(--focus-ring, 2px solid var(--color-focus, var(--ui-focus, var(--ui-primary, CanvasText)))); outline-offset: var(--focus-offset, 2px); }');
    expect(text).toContain('.ui-nav__link[aria-current="page"] .ui-nav__badge > [aria-hidden] { color: var(--ui-primary');
    expect(text).toMatch(/\.ui-nav__group\[data-color\] \.ui-nav__link\[aria-current="page"\] > :not\(\.ui-nav__label, \.ui-nav__badge, \.ui-nav__sr\) \{\s*color: inherit;/);
  });
});

describe("UiNavDrawer stacking", () => {
  it("opens above a Vuetify app bar (z-index 1004) and its scrim", () => {
    const css = readFileSync(resolve(process.cwd(), "src/nav/nav.css"), "utf8");
    const panel = Number(/__panel \{[^}]*z-index: (\d+)/.exec(css)?.[1]);
    const scrim = Number(/__scrim \{[^}]*z-index: (\d+)/.exec(css)?.[1]);
    expect(scrim).toBeGreaterThan(1004);
    expect(panel).toBeGreaterThan(scrim);
  });
});

describe("useRailMode", () => {
  it("remembers the rail mode per key and ignores a bad stored value", async () => {
    const { useRailMode } = await import("../src");
    const { nextTick } = await import("vue");
    const store = new Map<string, string>([["ui.rail.bad.v1", "\"x\""]]);
    const storage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value) };
    const rail = useRailMode("side", storage);
    expect(rail.collapsed.value).toBe(false);
    rail.toggle();
    await nextTick();
    expect(store.get("ui.rail.side.v1")).toBe("true");
    expect(useRailMode("side", storage).collapsed.value).toBe(true);
    expect(useRailMode("bad", storage).collapsed.value).toBe(false);
  });

  it("reads an old stored true as rail and false as expanded, and stores hidden as its name", async () => {
    const { useRailMode } = await import("../src");
    const { nextTick } = await import("vue");
    const store = new Map<string, string>([["ui.rail.old.v1", "true"], ["ui.rail.off.v1", "false"]]);
    const storage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value) };
    expect(useRailMode("old", storage).mode.value).toBe("rail");
    expect(useRailMode("off", storage).mode.value).toBe("expanded");
    const menu = useRailMode("off", storage);
    menu.mode.value = "hidden";
    await nextTick();
    expect(store.get("ui.rail.off.v1")).toBe('"hidden"');
    expect(useRailMode("off", storage).mode.value).toBe("hidden");
    expect(useRailMode("off", storage).collapsed.value).toBe(false);
    menu.toggle();
    await nextTick();
    expect(store.get("ui.rail.off.v1")).toBe("true");
  });
});
