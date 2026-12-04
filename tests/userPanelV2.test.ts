import axe from "axe-core";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";

import { UiAppShell, UiUserMenu } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const access = { groups: ["Editors", "Reviewers"], permissions: ["orders.read", "orders.write", "users.read"] };
const props = { name: "Alex Example", role: "Editor", email: "alex@example.com", access, shortcuts: true, about: true, report: true, page: { version: "1.0.0" }, updateAvailable: true };

function stubWidth(narrow: boolean): void {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: narrow && query.startsWith("(max-width"), addEventListener() {}, removeEventListener() {} }));
}

describe("UiUserMenu v2 panel", () => {
  it("orders the sections: identity, access, account links, preferences, help, update, sign out", async () => {
    const wrapper = mountAttached(UiUserMenu, { props, slots: { account: () => h("a", { href: "#a", "data-testid": "acct" }, "Profile") } });
    await wrapper.get(".ui-usermenu__button").trigger("click");
    const panel = wrapper.get(".ui-usermenu__panel").element;
    const at = (selector: string): number => {
      const found = panel.querySelector(selector);
      expect(found, selector).not.toBeNull();
      return [...panel.querySelectorAll("*")].indexOf(found as Element);
    };
    const order = [".ui-usermenu__who", "[data-testid=usermenu-access]", "[data-testid=acct]", ".ui-usermenu__prefs", "[data-testid=usermenu-help]", ".ui-usermenu__signout"].map(at);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(at("[data-testid=usermenu-help]")).toBeLessThan(at(".ui-usermenu__signout"));
  });

  it("shows groups as chips and discloses the permission list", async () => {
    const wrapper = mountAttached(UiUserMenu, { props });
    await wrapper.get(".ui-usermenu__button").trigger("click");
    expect(wrapper.findAll(".ui-usermenu__chip").map((chip) => chip.text())).toEqual(["Editors", "Reviewers"]);
    const toggle = wrapper.get("[data-testid=usermenu-permissions]");
    expect(toggle.text()).toBe("3 permissions");
    expect(toggle.attributes("aria-expanded")).toBe("false");
    expect(wrapper.get(".ui-usermenu__perms").isVisible()).toBe(false);
    await toggle.trigger("click");
    expect(toggle.attributes("aria-expanded")).toBe("true");
    expect(wrapper.get(".ui-usermenu__perms").text()).toContain("orders.write");
  });

  it("has no access section without `access`, and no Help rows without their props", async () => {
    const wrapper = mountAttached(UiUserMenu, { props: { name: "Alex" } });
    await wrapper.get(".ui-usermenu__button").trigger("click");
    expect(wrapper.find("[data-testid=usermenu-access]").exists()).toBe(false);
    expect(wrapper.find("[data-testid=usermenu-help]").exists()).toBe(false);
  });

  it("emits from the Help rows and closes the panel", async () => {
    const wrapper = mountAttached(UiUserMenu, { props });
    for (const id of ["shortcuts", "about", "report"] as const) {
      await wrapper.get(".ui-usermenu__button").trigger("click");
      await wrapper.get(`[data-testid=usermenu-${id}]`).trigger("click");
      expect(wrapper.emitted(id)).toHaveLength(1);
      expect(wrapper.get(".ui-usermenu__panel").isVisible()).toBe(false);
    }
  });

  it("returns focus to the button on Esc", async () => {
    const wrapper = mountAttached(UiUserMenu, { props });
    const button = wrapper.get(".ui-usermenu__button");
    await button.trigger("click");
    (wrapper.get("[data-testid=usermenu-about]").element as HTMLElement).focus();
    await wrapper.get("[data-testid=usermenu-about]").trigger("keydown", { key: "Escape" });
    await wrapper.vm.$nextTick();
    expect(document.activeElement).toBe(button.element);
  });

  it("menu placement shows the name beside the avatar, compact only the avatar", () => {
    const row = mountAttached(UiUserMenu, { props: { name: "Alex Example", placement: "menu" } });
    expect(row.get(".ui-usermenu").classes()).toContain("ui-usermenu--menu");
    expect(row.get(".ui-usermenu__label").text()).toBe("Alex Example");
    const compact = mountAttached(UiUserMenu, { props: { name: "Alex Example", placement: "menu", compact: true } });
    expect(compact.find(".ui-usermenu__label").exists()).toBe(false);
  });

  it("passes axe with the panel open", async () => {
    const wrapper = mountAttached(UiUserMenu, { props });
    await wrapper.get(".ui-usermenu__button").trigger("click");
    await wrapper.get("[data-testid=usermenu-permissions]").trigger("click");
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });

  it("is full width on a phone and opens upward in the menu foot (CSS)", () => {
    const css = readFileSync(resolve(process.cwd(), "src/shell/shell.css"), "utf8");
    expect(css).toMatch(/@media \(max-width: 599\.98px\) \{[^@]*\.ui-usermenu__panel \{ inset-inline: 0; width: auto/);
    expect(css).toMatch(/\.ui-usermenu--menu \.ui-usermenu__panel \{ inset-block-start: auto; inset-block-end: 100%/);
  });
});

describe("UiAppShell userPlacement", () => {
  function shell(extra: Record<string, unknown>) {
    return mountAttached(
      defineComponent({
        setup: () => () =>
          h(UiAppShell, { title: "T", ...extra }, {
            user: ({ placement, collapsed }: { placement: "bar" | "menu"; collapsed: boolean }) => h(UiUserMenu, { name: "Alex Example", placement, compact: collapsed }),
            default: () => h("p", "x"),
          }),
      }),
    );
  }

  it("keeps the block in the bar by default", () => {
    stubWidth(false);
    const wrapper = shell({});
    expect(wrapper.find(".ui-shell__tools .ui-usermenu").exists()).toBe(true);
    expect(wrapper.find("[data-testid=shell-rail-user]").exists()).toBe(false);
  });

  it("menu: the menu foot on desktop, the bar on a phone", () => {
    stubWidth(false);
    const wide = shell({ userPlacement: "menu" });
    expect(wide.find(".ui-shell__tools .ui-usermenu").exists()).toBe(false);
    expect(wide.find("[data-testid=shell-rail-user] .ui-usermenu--menu").exists()).toBe(true);
    wide.unmount();
    stubWidth(true);
    const phone = shell({ userPlacement: "menu" });
    expect(phone.find(".ui-shell__tools .ui-usermenu").exists()).toBe(true);
    expect(phone.find("[data-testid=shell-rail-user]").exists()).toBe(false);
  });
});
