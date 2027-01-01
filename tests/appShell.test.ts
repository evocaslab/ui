// UiNavFooter (version, About, collapse) and UiAppShell (the bar and the menu as one frame): names, states, focus, axe.
import axe from "axe-core";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick, ref } from "vue";

import { defineNav, UiAppShell, UiNav, UiNavFooter, UiUserMenu, type MenuMode } from "../src";
import { cleanup, mountAttached } from "./helpers";

const groups = defineNav([{ id: "g", label: "Work", items: [{ id: "a", label: "Alpha", to: "/a" }, { id: "b", label: "Beta", to: "/b" }] }]);
const version = { version: "0.1.0", build: "37fcda006f39", date: "2026-11-22" };

function stubWidth(narrow: boolean): void {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: narrow && query.startsWith("(max-width"), addEventListener() {}, removeEventListener() {} }));
}
beforeEach(() => {
  localStorage.clear();
  stubWidth(false);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("UiNavFooter", () => {
  it("shows an update dot and names it on the About row only when updateAvailable", async () => {
    const quiet = mountAttached(UiNavFooter, { props: { version } });
    expect(quiet.find("[data-testid=nav-update-dot]").exists()).toBe(false);
    const wrapper = mountAttached(UiNavFooter, { props: { version, updateAvailable: true } });
    expect(wrapper.find("[data-testid=nav-update-dot]").exists()).toBe(true);
    expect(wrapper.get("[data-testid=nav-about]").attributes("aria-label")).toBe("v0.1.0, About, Update available");
    expect((await axe.run(document.body, { rules: { region: { enabled: false } } })).violations).toEqual([]);
  });

  it("shows the version as one short line and keeps the build and date in the tooltip", () => {
    const wrapper = mountAttached(UiNavFooter, { props: { version } });
    const about = wrapper.get("[data-testid=nav-about]");
    expect(about.text()).toBe("v0.1.0");
    expect(about.attributes("title")).toBe("v0.1.0 · 37fcda006f39 · 2026-11-22");
    expect(about.attributes("aria-label")).toBe("v0.1.0, About");
  });

  it("reads About when there is no version, and the About row can be dropped", () => {
    expect(mountAttached(UiNavFooter).get("[data-testid=nav-about]").text()).toBe("About");
    expect(mountAttached(UiNavFooter, { props: { about: false } }).find("[data-testid=nav-about]").exists()).toBe(false);
  });

  it("emits about and toggle; the collapse control says which way it goes and is hidden on request", async () => {
    const wrapper = mountAttached(UiNavFooter, { props: { version } });
    await wrapper.get("[data-testid=nav-about]").trigger("click");
    await wrapper.get("[data-testid=nav-toggle]").trigger("click");
    expect(wrapper.emitted("about")).toHaveLength(1);
    expect(wrapper.emitted("toggle")).toHaveLength(1);
    expect(wrapper.get("[data-testid=nav-toggle]").attributes()).toMatchObject({ "aria-expanded": "true", "aria-label": "Collapse the menu" });
    expect(mountAttached(UiNavFooter, { props: { collapsible: false } }).find("[data-testid=nav-toggle]").exists()).toBe(false);
  });

  it("is only icons in the rail, each with an accessible name and a tooltip", () => {
    const wrapper = mountAttached(UiNavFooter, { props: { version, collapsed: true } });
    const toggle = wrapper.get("[data-testid=nav-toggle]");
    expect(toggle.attributes()).toMatchObject({ "aria-expanded": "false", "aria-label": "Expand the menu", title: "Expand the menu" });
    expect(wrapper.get("[data-testid=nav-about]").attributes("title")).toContain("37fcda006f39");
    for (const label of wrapper.findAll(".ui-nav-footer__label")) expect(label.classes()).toContain("ui-sr");
  });

  it("lines up with the entries: the stylesheet gives the rows the entries' height, padding and gap, and truncates", () => {
    const css = readFileSync(resolve(process.cwd(), "src/nav/nav.css"), "utf8");
    const row = /\.ui-nav-footer \.ui-nav-footer__row \{([^}]*)\}/.exec(css)?.[1] ?? "";
    const link = /\.ui-nav__link \{([^}]*)\}/.exec(css)?.[1] ?? "";
    for (const rule of ["min-height: 44px", "padding: 0 0.75rem", "gap: 0.75rem"]) {
      expect(row).toContain(rule);
      expect(link).toContain(rule);
    }
    expect(css).toMatch(/\.ui-nav-footer__label \{[^}]*text-overflow: ellipsis/);
  });

  it("passes axe", async () => {
    const wrapper = mountAttached(UiNavFooter, { props: { version } });
    const result = await axe.run(wrapper.element);
    expect(result.violations).toEqual([]);
  });
});

function shell(props: Record<string, unknown> = {}) {
  return mountAttached(
    defineComponent({
      setup() {
        const path = ref("/a");
        return () =>
          h(UiAppShell, { title: "Alpha", path: path.value, version, search: true, searchKeys: "Ctrl K", ...props }, {
            brand: ({ variant }: { variant: string }) => h("span", { "data-variant": variant }, "Brand"),
            nav: ({ collapsed }: { collapsed: boolean }) => h(UiNav, { groups, url: path.value, label: "Main", collapsed }),
            actions: () => h("button", { type: "button" }, "New"),
            user: ({ placement, collapsed }: { placement: "bar" | "menu"; collapsed: boolean }) => h(UiUserMenu, { name: "Alex Example", role: "Editor", placement, compact: collapsed }),
            default: () => h("p", "Content"),
          });
      },
    }),
  );
}

/** Open the foot's mode chooser and pick a mode, as a user does. */
async function chooseMode(wrapper: ReturnType<typeof shell>, mode: string): Promise<void> {
  await wrapper.get("[data-testid=nav-mode]").trigger("click");
  await wrapper.get(`[data-testid=nav-mode-${mode}]`).trigger("click");
}

describe("UiAppShell landmarks", () => {
  it("names the menu rail as a region, so its brand and foot are inside a landmark", async () => {
    const wrapper = shell();
    expect(wrapper.get(".ui-shell__rail").attributes()).toMatchObject({ role: "region", "aria-label": expect.any(String) });
    const result = await axe.run(document.body, { runOnly: { type: "rule", values: ["region"] } });
    const inMenu = result.violations.flatMap((v) => v.nodes).filter((node) => node.html.includes("ui-shell__nav"));
    expect(inMenu).toEqual([]);
  });
});

describe("UiAppShell userPlacement", () => {
  it("keeps the user block in the bar by default", () => {
    const wrapper = shell();
    expect(wrapper.find(".ui-shell__tools .ui-usermenu").exists()).toBe(true);
    expect(wrapper.find(".ui-shell__rail-foot .ui-usermenu").exists()).toBe(false);
  });

  it("puts it in the menu foot on desktop with userPlacement=menu, compact in the icon rail", async () => {
    const wrapper = shell({ userPlacement: "menu" });
    expect(wrapper.find(".ui-shell__tools .ui-usermenu").exists()).toBe(false);
    expect(wrapper.find(".ui-shell__rail-foot .ui-usermenu--menu .ui-usermenu__label").text()).toBe("Alex Example");
    await chooseMode(wrapper, "compact");
    expect(wrapper.find(".ui-shell__rail-foot .ui-usermenu__label").exists()).toBe(false);
  });

  it("stays in the bar on a phone and when the wide menu is hidden", () => {
    stubWidth(true);
    const phone = shell({ userPlacement: "menu" });
    expect(phone.find(".ui-shell__tools .ui-usermenu--bar").exists()).toBe(true);
    expect(phone.find(".ui-shell__rail-foot .ui-usermenu").exists()).toBe(false);
    cleanup();
    stubWidth(false);
    const hidden = shell({ userPlacement: "menu", menu: "hidden" });
    expect(hidden.find(".ui-shell__tools .ui-usermenu--bar").exists()).toBe(true);
  });
});

describe("UiAppShell wide", () => {
  it("has the skip link first, a banner, a named menu with the nav, and a focusable main; no menu button", () => {
    const wrapper = shell();
    expect(wrapper.element.querySelector("a.ui-shell__skip")?.getAttribute("href")).toBe("#main");
    expect(wrapper.element.querySelector("header.ui-shell__bar")).not.toBeNull();
    expect(wrapper.element.querySelector("div[aria-label=Menu] nav[aria-label=Main]")).not.toBeNull();
    expect(wrapper.element.querySelector("aside")).toBeNull();
    expect(wrapper.element.querySelector("main#main")?.getAttribute("tabindex")).toBe("-1");
    expect(wrapper.find("[data-testid=shell-menu-open]").exists()).toBe(false);
    expect(wrapper.get("[data-testid=shell-title]").text()).toBe("Alpha");
    expect(wrapper.element.querySelector("h1")).toBeNull();
  });

  it("collapses to the icon rail through the foot control only, and remembers it", async () => {
    const wrapper = shell();
    expect(wrapper.get(".ui-shell__rail-head [data-variant]").attributes("data-variant")).toBe("full");
    await chooseMode(wrapper, "compact");
    expect(wrapper.get(".ui-shell").classes()).toContain("ui-shell--collapsed");
    expect(wrapper.get(".ui-shell__rail-head [data-variant]").attributes("data-variant")).toBe("mark");
    expect(wrapper.get(".ui-nav").classes()).toContain("ui-nav--collapsed");
    expect(localStorage.getItem("ui.shell.nav.v2")).toBe('{"mode":"compact","side":"start"}');
  });

  it("is controlled when collapsed is given, and emits the change", async () => {
    const wrapper = shell({ collapsed: false });
    await chooseMode(wrapper, "compact");
    expect(wrapper.findComponent(UiAppShell).emitted("update:collapsed")).toEqual([[true]]);
    expect(wrapper.get(".ui-shell").classes()).not.toContain("ui-shell--collapsed");
  });

  it("shows the search button, the actions slot and the user's role; hides unused slots", async () => {
    const wrapper = shell();
    expect(wrapper.get("[data-testid=shell-search] .ui-shell__search-label").text()).toBe("Search");
    expect(wrapper.get(".ui-shell__actions").text()).toBe("New");
    await wrapper.get(".ui-usermenu__button").trigger("click");
    expect(wrapper.get("[data-testid=usermenu-role]").text()).toBe("Editor");
    const plain = mountAttached(UiAppShell, { props: { title: "T" } });
    expect(plain.find("[data-testid=shell-search]").exists()).toBe(false);
    expect(plain.find(".ui-shell__actions").exists()).toBe(false);
    expect(plain.find("[data-testid=nav-about]").exists()).toBe(false);
  });

  it("passes axe as a whole page (landmarks included), expanded and collapsed", async () => {
    const wrapper = shell();
    expect((await axe.run(wrapper.element, { rules: { "color-contrast": { enabled: false } } })).violations).toEqual([]);
    await chooseMode(wrapper, "compact");
    expect((await axe.run(wrapper.element, { rules: { "color-contrast": { enabled: false } } })).violations).toEqual([]);
  });
});

describe("UiAppShell narrow", () => {
  beforeEach(() => stubWidth(true));

  it("has the menu button in the bar, the brand mark, no collapse control, and an inert closed drawer", () => {
    const wrapper = shell();
    const open = wrapper.get("[data-testid=shell-menu-open]");
    expect(open.attributes()).toMatchObject({ "aria-expanded": "false", "aria-label": "Open the menu" });
    expect(wrapper.get(".ui-shell__bar [data-variant]").attributes("data-variant")).toBe("mark");
    expect(wrapper.find("[data-testid=nav-toggle]").exists()).toBe(false);
    expect(wrapper.get(".ui-shell__rail").attributes("inert")).toBeDefined();
  });

  it("opens with focus inside, closes on Esc and returns focus to the button", async () => {
    const wrapper = shell();
    const open = wrapper.get("[data-testid=shell-menu-open]");
    (open.element as HTMLElement).focus();
    await open.trigger("click");
    await nextTick();
    await nextTick();
    expect(open.attributes("aria-expanded")).toBe("true");
    expect(wrapper.get(".ui-shell__rail").attributes("inert")).toBeUndefined();
    expect(wrapper.get(".ui-shell__rail").element.contains(document.activeElement)).toBe(true);
    await wrapper.get(".ui-shell").trigger("keydown", { key: "Escape" });
    await nextTick();
    expect(open.attributes("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(open.element);
  });

  it("closes on the scrim and the close button, and always shows the expanded menu", async () => {
    const wrapper = shell();
    localStorage.setItem("ui.rail.nav.v1", "true");
    await wrapper.get("[data-testid=shell-menu-open]").trigger("click");
    expect(wrapper.get(".ui-nav").classes()).not.toContain("ui-nav--collapsed");
    await wrapper.get(".ui-shell__scrim").trigger("click");
    expect(wrapper.find(".ui-shell__scrim").exists()).toBe(false);
    await wrapper.get("[data-testid=shell-menu-open]").trigger("click");
    await wrapper.get("[data-testid=shell-menu-close]").trigger("click");
    expect(wrapper.get("[data-testid=shell-menu-open]").attributes("aria-expanded")).toBe("false");
  });

  it("passes axe", async () => {
    const wrapper = shell();
    expect((await axe.run(wrapper.element, { rules: { "color-contrast": { enabled: false } } })).violations).toEqual([]);
  });

  it("makes the skip link, the bar and main inert while the drawer is open, and gives them back on close", async () => {
    const wrapper = shell();
    const outside = [".ui-shell__skip", ".ui-shell__bar", ".ui-shell__main"];
    for (const selector of outside) expect(wrapper.get(selector).attributes("inert")).toBeUndefined();
    await wrapper.get("[data-testid=shell-menu-open]").trigger("click");
    for (const selector of outside) expect(wrapper.get(selector).attributes("inert")).toBeDefined();
    expect(wrapper.get(".ui-shell__rail").attributes("inert")).toBeUndefined();
    await wrapper.get("[data-testid=shell-menu-close]").trigger("click");
    for (const selector of outside) expect(wrapper.get(selector).attributes("inert")).toBeUndefined();
  });

  it("keeps Tab in the drawer: every tab stop outside an inert subtree is in the drawer, the close button last", async () => {
    const wrapper = shell();
    await wrapper.get("[data-testid=shell-menu-open]").trigger("click");
    await nextTick();
    const stops = tabStops(wrapper.element);
    const rail = wrapper.get(".ui-shell__rail").element;
    expect(stops.length).toBeGreaterThan(1);
    for (const stop of stops) expect(rail.contains(stop)).toBe(true);
    expect(stops.at(-1)).toBe(wrapper.get("[data-testid=shell-menu-close]").element);
  });

  it("passes axe with the drawer open", async () => {
    const wrapper = shell();
    await wrapper.get("[data-testid=shell-menu-open]").trigger("click");
    expect((await axe.run(wrapper.element, { rules: { "color-contrast": { enabled: false } } })).violations).toEqual([]);
  });
});

/** The elements Tab can reach: focusable, not tabindex -1, not inside an `inert` subtree (jsdom does not move focus on Tab). */
function tabStops(root: Element): Element[] {
  const focusable = root.querySelectorAll("a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]");
  return [...focusable].filter((element) => element.getAttribute("tabindex") !== "-1" && element.closest("[inert]") === null);
}

describe("UiAppShell menu modes", () => {
  it("hidden: no menu in the page, the menu button in the bar opens it as the drawer, Esc takes it out again", async () => {
    const wrapper = shell({ menu: "hidden" });
    expect(wrapper.find("[data-testid=shell-nav]").exists()).toBe(false);
    expect(wrapper.find(".ui-shell__rail").exists()).toBe(false);
    const open = wrapper.get("[data-testid=shell-menu-open]");
    expect(open.attributes()).toMatchObject({ "aria-expanded": "false", "aria-label": "Open the menu" });
    expect(wrapper.get(".ui-shell").classes()).toEqual(expect.arrayContaining(["ui-shell--drawer", "ui-shell--hidden"]));
    (open.element as HTMLElement).focus();
    await open.trigger("click");
    await nextTick();
    await nextTick();
    const rail = wrapper.get(".ui-shell__rail");
    expect(rail.element.contains(document.activeElement)).toBe(true);
    expect(wrapper.get(".ui-nav").classes()).not.toContain("ui-nav--collapsed");
    expect(wrapper.find("[data-testid=nav-toggle]").exists()).toBe(false);
    // Wide and hidden the panel is an overlay, not a modal: the page stays reachable and no scrim is drawn.
    expect(wrapper.get(".ui-shell__main").attributes("inert")).toBeUndefined();
    expect(wrapper.find(".ui-shell__scrim").exists()).toBe(false);
    await wrapper.get(".ui-shell").trigger("keydown", { key: "Escape" });
    await nextTick();
    expect(wrapper.find(".ui-shell__rail").exists()).toBe(false);
    expect(document.activeElement).toBe(open.element);
  });

  it.each([
    ["true", "rail"],
    ["false", "expanded"],
    ['"hidden"', "hidden"],
    ['"x"', "expanded"],
  ])("restores the stored value %s as %s", (stored, mode) => {
    localStorage.setItem("ui.rail.nav.v1", stored);
    const wrapper = shell();
    const classes = wrapper.get(".ui-shell").classes();
    expect(classes.includes("ui-shell--collapsed")).toBe(mode === "rail");
    expect(classes.includes("ui-shell--hidden")).toBe(mode === "hidden");
    expect(wrapper.find(".ui-shell__rail").exists()).toBe(mode !== "hidden");
  });

  it("is controlled with menu, emits update:menu from the foot control, and remembers a mode the app sets", async () => {
    const menu = ref<MenuMode>("expanded");
    const wrapper = mountAttached(
      defineComponent({
        setup: () => () =>
          h(UiAppShell, { title: "T", menu: menu.value, "onUpdate:menu": (value: MenuMode) => (menu.value = value) }, { nav: () => h("a", { href: "/a" }, "A") }),
      }),
    );
    await chooseMode(wrapper, "compact");
    expect(menu.value).toBe("compact");
    expect(wrapper.get(".ui-shell").classes()).toContain("ui-shell--collapsed");
    expect(localStorage.getItem("ui.shell.nav.v2")).toBe('{"mode":"compact","side":"start"}');
    menu.value = "hidden";
    await nextTick();
    expect(wrapper.find(".ui-shell__rail").exists()).toBe(false);
    expect(localStorage.getItem("ui.shell.nav.v2")).toBe('{"mode":"hidden","side":"start"}');
  });

  it("narrow: a stored hidden is the ordinary closed drawer", () => {
    stubWidth(true);
    localStorage.setItem("ui.rail.nav.v1", '"hidden"');
    const wrapper = shell();
    expect(wrapper.get(".ui-shell").classes()).not.toContain("ui-shell--hidden");
    expect(wrapper.get(".ui-shell__rail").attributes("inert")).toBeDefined();
  });

  it.each(["expanded", "rail", "hover", "hidden"])("passes axe as a whole page in %s mode, and hidden with the drawer open", async (mode) => {
    const wrapper = shell({ menu: mode });
    const options = { rules: { "color-contrast": { enabled: false } } };
    expect((await axe.run(wrapper.element, options)).violations).toEqual([]);
    if (mode !== "hidden") return;
    await wrapper.get("[data-testid=shell-menu-open]").trigger("click");
    expect((await axe.run(wrapper.element, options)).violations).toEqual([]);
  });
});

describe("UiAppShell embedded and bare", () => {
  it("embedded drops the page landmarks", () => {
    const wrapper = shell({ embedded: true });
    expect(wrapper.element.querySelector("header, aside, main")).toBeNull();
  });

  it("bare keeps the brand and the tools and has no menu", () => {
    const wrapper = shell({ bare: true });
    expect(wrapper.find(".ui-shell__nav").exists()).toBe(false);
    expect(wrapper.get(".ui-shell__bar [data-variant]").attributes("data-variant")).toBe("auto");
    expect(shell({ bare: true, title: undefined }).find(".ui-shell__heading").exists()).toBe(false);
  });

  it("bare keeps the title when one is given", () => {
    expect(shell({ bare: true, title: "Orders" }).get('[data-testid="shell-title"]').text()).toBe("Orders");
  });

  it("colours the bar with --ui-shell-bg and leaves the page transparent", () => {
    const css = readFileSync(resolve(process.cwd(), "src/shell/appShell.css"), "utf8");
    expect(/\.ui-shell \{([^}]*)\}/.exec(css)?.[1]).toContain("var(--ui-shell-page-bg, transparent)");
    expect(/\.ui-shell__bar \{([^}]*)\}/.exec(css)?.[1]).toContain("var(--ui-shell-bg, Canvas)");
  });
});

describe("shell stylesheet", () => {
  it("tightens the bar's and tools' column gap below 360 px and keeps the 44 px targets (B-261126-ui-shell-bar-320)", () => {
    const css = readFileSync(resolve(process.cwd(), "src/shell/appShell.css"), "utf8");
    expect(css).toMatch(/@media \(max-width: 359\.98px\) \{ \.ui-shell__bar, \.ui-shell__tools \{ column-gap: 0\.25rem; \} \}/);
    expect(/\.ui-shell__button \{([^}]*)\}/.exec(css)?.[1]).toContain("min-width: 44px; min-height: 44px");
  });

  it("gives the rail header and the bar one height and one border, so brand and title share a line", () => {
    const css = readFileSync(resolve(process.cwd(), "src/shell/appShell.css"), "utf8");
    expect(/\.ui-shell__bar \{([^}]*)\}/.exec(css)?.[1]).toContain("min-height: var(--ui-shell-bar-h)");
    expect(/\.ui-shell__rail-head \{([^}]*)\}/.exec(css)?.[1]).toContain("min-height: var(--ui-shell-bar-h)");
    expect(css).toMatch(/\.ui-shell__rail-head \{[^}]*border-bottom: 1px solid var\(--ui-shell-border-color\)/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{ \.ui-shell--narrow \.ui-shell__rail \{ transition: none/);
  });
});

describe("UiAppShell drawer swipe (B-261206-polish-touch-gestures)", () => {
  function drag(target: Element, from: number, to: number, y = 40): void {
    const fire = (type: string, x: number): void => {
      target.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, pointerType: "touch", bubbles: true, button: 0 }));
    };
    fire("pointerdown", from);
    fire("pointermove", (from + to) / 2);
    fire("pointermove", to);
    fire("pointerup", to);
  }
  const opened = async (props: Record<string, unknown> = {}) => {
    stubWidth(true);
    const wrapper = shell(props);
    await wrapper.get("[data-testid=shell-menu-open]").trigger("click");
    await nextTick();
    return wrapper;
  };

  it("a swipe towards the edge closes the open drawer and the menu button gets the focus back, like Esc and the close button", async () => {
    const wrapper = await opened();
    const rail = wrapper.get(".ui-shell__rail").element;
    drag(rail, 200, 185); // under the flick distance and the threshold: springs back
    await nextTick();
    expect(wrapper.get("[data-testid=shell-menu-open]").attributes("aria-expanded")).toBe("true");
    drag(rail, 250, 100);
    await nextTick();
    await nextTick();
    expect(wrapper.get("[data-testid=shell-menu-open]").attributes("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(wrapper.get("[data-testid=shell-menu-open]").element);
  });

  it("ignores a swipe away from the edge, and the keyboard closes it as before", async () => {
    const wrapper = await opened();
    drag(wrapper.get(".ui-shell__rail").element, 100, 250);
    await nextTick();
    expect(wrapper.get("[data-testid=shell-menu-open]").attributes("aria-expanded")).toBe("true");
    await wrapper.get(".ui-shell").trigger("keydown", { key: "Escape" });
    await nextTick();
    expect(wrapper.get("[data-testid=shell-menu-open]").attributes("aria-expanded")).toBe("false");
  });

  it("closes with a swipe to the right when the menu is on the end side", async () => {
    const wrapper = await opened({ side: "end" });
    drag(wrapper.get(".ui-shell__rail").element, 100, 250);
    await nextTick();
    expect(wrapper.get("[data-testid=shell-menu-open]").attributes("aria-expanded")).toBe("false");
  });

  it("does nothing on the wide rail", async () => {
    const wrapper = shell();
    const rail = wrapper.get(".ui-shell__rail");
    drag(rail.element, 250, 100);
    await nextTick();
    expect(wrapper.find(".ui-shell__rail").exists()).toBe(true);
    expect(rail.attributes("style") ?? "").not.toContain("translateX");
  });

  it("keeps the vertical scroll of the drawer to the browser", () => {
    const css = readFileSync(resolve(process.cwd(), "src/shell/appShell.css"), "utf8");
    expect(css).toMatch(/\.ui-shell--drawer \.ui-shell__rail \{ touch-action: pan-y; \}/);
  });
});

describe("UiAppShell bare while the drawer is open", () => {
  it("gives the page back: nothing stays inert", async () => {
    stubWidth(true);
    const bare = ref(false);
    const wrapper = mountAttached(
      defineComponent({
        render: () =>
          h(UiAppShell, { title: "T", path: "/a", bare: bare.value }, {
            nav: () => h(UiNav, { groups, url: "/a", label: "Main" }),
            default: () => h("p", "Content"),
          }),
      }),
    );
    await wrapper.get("[data-testid=shell-menu-open]").trigger("click");
    expect(wrapper.get(".ui-shell__main").attributes("inert")).toBeDefined();
    bare.value = true;
    await nextTick();
    await nextTick();
    expect(wrapper.get(".ui-shell__main").attributes("inert")).toBeUndefined();
    expect(wrapper.get(".ui-shell__bar").attributes("inert")).toBeUndefined();
  });
});
