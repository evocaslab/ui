// Shell gaps found at the first app adoption: Sign out hidden, nav descriptions, a mark on the menu button, the name in the bar.
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";

import { defineNav, UiAppShell, UiNav, UiUserMenu } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("UiUserMenu showSignOut and showName", () => {
  it("keeps Sign out by default and drops it with showSignOut=false", async () => {
    const shown = mountAttached(UiUserMenu, { props: { name: "Alex Example" } });
    expect(shown.find(".ui-usermenu__signout").exists()).toBe(true);
    const hidden = mountAttached(UiUserMenu, { props: { name: "Alex Example", showSignOut: false } });
    await hidden.get("button.ui-usermenu__button").trigger("click");
    expect(hidden.find(".ui-usermenu__signout").exists()).toBe(false);
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });

  it("shows no name in the bar by default, the name beside the avatar with showName, without doubling the accessible name", async () => {
    const plain = mountAttached(UiUserMenu, { props: { name: "Alex Example" } });
    expect(plain.find(".ui-usermenu__label").exists()).toBe(false);
    const named = mountAttached(UiUserMenu, { props: { name: "Alex Example", showName: true } });
    const label = named.get(".ui-usermenu__label");
    expect(label.text()).toBe("Alex Example");
    expect(label.attributes("aria-hidden")).toBe("true");
    expect(named.get(".ui-usermenu").classes()).toContain("ui-usermenu--named");
    expect(named.get("button.ui-usermenu__button .ui-sr").text()).toBe("Alex Example");
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });
});

describe("UiNav description", () => {
  const groups = defineNav([
    {
      id: "g",
      label: "Work",
      items: [
        { id: "a", label: "Alpha", to: "/a", description: "All alpha things", items: [{ id: "c", label: "Child", to: "/a/c", description: "A child page" }] },
        { id: "b", label: "Beta", to: "/b" },
      ],
    },
  ]);

  it("gives the link a tooltip and an accessible description; entries without one get neither", async () => {
    const wrapper = mountAttached(UiNav, { props: { groups, url: "/b", label: "Main" } });
    const [alpha, child, beta] = ["/a", "/a/c", "/b"].map((href) => wrapper.get(`a[href="${href}"]`));
    expect(alpha?.attributes("title")).toBe("All alpha things");
    const id = alpha?.attributes("aria-describedby") ?? "";
    expect(id).not.toBe("");
    expect(alpha?.get(`#${CSS.escape(id)}`).text()).toBe("All alpha things");
    expect(child?.attributes("title")).toBe("A child page");
    expect(child?.attributes("aria-describedby")).toBeDefined();
    expect(beta?.attributes("title")).toBeUndefined();
    expect(beta?.attributes("aria-describedby")).toBeUndefined();
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });

  it("in the icon rail the tooltip is the label and the description", () => {
    const wrapper = mountAttached(UiNav, { props: { groups, url: "/b", label: "Main", collapsed: true } });
    expect(wrapper.get('a[href="/a"]').attributes("title")).toBe("Alpha: All alpha things");
    expect(wrapper.get('a[href="/b"]').attributes("title")).toBe("Beta");
  });
});

describe("UiAppShell menuBadge", () => {
  const nav = defineNav([{ id: "g", label: "Work", items: [{ id: "a", label: "Alpha", to: "/a" }] }]);
  function narrowShell(props: Record<string, unknown>) {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.startsWith("(max-width"), addEventListener() {}, removeEventListener() {} }));
    return mountAttached(
      defineComponent({
        setup: () => () => h(UiAppShell, { title: "Alpha", path: "/a", ...props }, { nav: () => h(UiNav, { groups: nav, url: "/a", label: "Main" }), default: () => h("p", "Content") }),
      }),
    );
  }

  it("has no mark by default, or for 0 and false", () => {
    for (const menuBadge of [undefined, 0, false]) {
      const wrapper = narrowShell({ menuBadge });
      expect(wrapper.find("[data-testid=shell-menu-mark]").exists()).toBe(false);
      expect(wrapper.get("[data-testid=shell-menu-open]").attributes("aria-label")).toBe("Open the menu");
      wrapper.unmount();
    }
  });

  it("shows a count, capped at 99+, named in the button's accessible name", () => {
    const wrapper = narrowShell({ menuBadge: 3, menuBadgeLabel: "3 waiting" });
    const mark = wrapper.get("[data-testid=shell-menu-mark]");
    expect(mark.text()).toBe("3");
    expect(mark.attributes("aria-hidden")).toBe("true");
    expect(wrapper.get("[data-testid=shell-menu-open]").attributes("aria-label")).toBe("Open the menu, 3 waiting");
    const capped = narrowShell({ menuBadge: 120 });
    expect(capped.get("[data-testid=shell-menu-mark]").text()).toBe("99+");
    expect(capped.get("[data-testid=shell-menu-open]").attributes("aria-label")).toBe("Open the menu, 99+");
  });

  it("true is a dot with no text; the label names it", async () => {
    const wrapper = narrowShell({ menuBadge: true, menuBadgeLabel: "Updates waiting" });
    const mark = wrapper.get("[data-testid=shell-menu-mark]");
    expect(mark.text()).toBe("");
    expect(mark.classes()).toContain("ui-shell__mark--dot");
    expect(wrapper.get("[data-testid=shell-menu-open]").attributes("aria-label")).toBe("Open the menu, Updates waiting");
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });
});
