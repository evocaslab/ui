import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick, ref } from "vue";

import { UiCommandPalette, UiPageList, UiShortcutsHelp, UiUserMenu, createShortcuts, filterCommands, formatKeys, useShortcuts } from "../src";
import type { Command, ShortcutRegistry } from "../src";
import { axeOptions, cleanup, dialogAxeContext, mountAttached, vuetify } from "./helpers";

afterEach(cleanup);

const key = (init: KeyboardEventInit, target: EventTarget = document.body): KeyboardEvent => {
  const event = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
};

describe("shortcut registry", () => {
  it("runs the binding that matches and prevents the default; mod is Ctrl or Cmd by platform", () => {
    const run = vi.fn();
    const pc = createShortcuts({ mac: false });
    pc.register({ id: "p", keys: "mod+k", label: "Palette", run });
    expect(pc.handle(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, cancelable: true }))).toBe(true);
    expect(pc.handle(new KeyboardEvent("keydown", { key: "k", metaKey: true }))).toBe(false);
    const mac = createShortcuts({ mac: true });
    mac.register({ id: "p", keys: "mod+k", label: "Palette", run });
    expect(mac.handle(new KeyboardEvent("keydown", { key: "k", metaKey: true }))).toBe(true);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("matches ? with or without shift, but a plain letter not with extra modifiers", () => {
    const run = vi.fn();
    const registry = createShortcuts({ mac: false });
    registry.register([
      { id: "h", keys: "?", label: "Help", run },
      { id: "n", keys: "n", label: "New", run },
    ]);
    expect(registry.handle(new KeyboardEvent("keydown", { key: "?", shiftKey: true }))).toBe(true);
    expect(registry.handle(new KeyboardEvent("keydown", { key: "n", ctrlKey: true }))).toBe(false);
    expect(registry.handle(new KeyboardEvent("keydown", { key: "n" }))).toBe(true);
  });

  it("ignores unmodified bindings while typing in a field but not Ctrl/Cmd bindings", () => {
    const run = vi.fn();
    const registry = createShortcuts({ mac: false });
    registry.register([
      { id: "h", keys: "?", label: "Help", run },
      { id: "p", keys: "mod+k", label: "Palette", run },
    ]);
    const input = document.createElement("input");
    document.body.append(input);
    key({ key: "?" }, input);
    document.addEventListener("keydown", (event) => registry.handle(event), { once: true });
    key({ key: "?" }, input);
    expect(run).not.toHaveBeenCalled();
    document.addEventListener("keydown", (event) => registry.handle(event), { once: true });
    key({ key: "k", ctrlKey: true }, input);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("lets the latest registration win, and a removed or switched-off binding does nothing", () => {
    const first = vi.fn();
    const second = vi.fn();
    const registry = createShortcuts({ mac: false });
    registry.register({ id: "a", keys: "g", label: "A", run: first });
    const remove = registry.register({ id: "b", keys: "g", label: "B", run: second });
    registry.handle(new KeyboardEvent("keydown", { key: "g" }));
    expect([first.mock.calls.length, second.mock.calls.length]).toEqual([0, 1]);
    remove();
    registry.handle(new KeyboardEvent("keydown", { key: "g" }));
    expect(first).toHaveBeenCalledTimes(1);
    registry.register({ id: "c", keys: "x", label: "C", when: () => false, run: first });
    expect(registry.handle(new KeyboardEvent("keydown", { key: "x" }))).toBe(false);
  });

  it("formats key caps for the platform and filters commands by every word, label starts first", () => {
    expect(formatKeys("mod+shift+k", false)).toEqual(["Ctrl", "Shift", "K"]);
    expect(formatKeys("mod+k", true)).toEqual(["⌘", "K"]);
    expect(formatKeys("?", false)).toEqual(["?"]);
    const commands: Command[] = [
      { id: "1", label: "Open settings", run: () => undefined },
      { id: "2", label: "Settings export", group: "Data", run: () => undefined },
      { id: "3", label: "Sign out", run: () => undefined },
    ];
    expect(filterCommands(commands, "sett").map((c) => c.id)).toEqual(["2", "1"]);
    expect(filterCommands(commands, "data exp").map((c) => c.id)).toEqual(["2"]);
    expect(filterCommands(commands, "").length).toBe(3);
  });

  it("useShortcuts listens on the document while mounted and stops on unmount", () => {
    const run = vi.fn();
    const registry = createShortcuts({ mac: false });
    const wrapper = mountAttached(
      defineComponent({
        setup() {
          useShortcuts([{ id: "n", keys: "alt+n", label: "New", run }], registry);
          return () => h("div");
        },
      }),
    );
    key({ key: "n", altKey: true });
    expect(run).toHaveBeenCalledTimes(1);
    wrapper.unmount();
    key({ key: "n", altKey: true });
    expect(run).toHaveBeenCalledTimes(1);
    expect(registry.shortcuts.value).toEqual([]);
  });
});

describe("UiCommandPalette", () => {
  function palette(commands: Command[]) {
    const open = ref(true);
    mountAttached(
      defineComponent({ setup: () => () => h(UiCommandPalette, { modelValue: open.value, commands, "onUpdate:modelValue": (v: boolean) => (open.value = v) }) }),
      { global: { plugins: [vuetify()] } },
    );
    return open;
  }
  const input = (): HTMLInputElement => {
    const found = document.querySelector<HTMLInputElement>(".ui-palette__input");
    if (found === null) throw new Error("palette input missing");
    return found;
  };
  const options = () => [...document.querySelectorAll(".ui-palette__option")].map((li) => li.textContent?.trim());

  it("filters while typing, moves with the arrows, runs on Enter after closing, and passes axe", async () => {
    const order: string[] = [];
    const open = palette([
      { id: "a", label: "Open reports", keys: "g r", run: () => order.push(`a:${open.value}`) },
      { id: "b", label: "Open settings", run: () => order.push(`b:${open.value}`) },
    ]);
    await flushPromises();
    expect(input().getAttribute("role")).toBe("combobox");
    expect(document.querySelector("[role=status]")?.textContent).toBe("2 commands");
    expect((await axe.run(dialogAxeContext, axeOptions)).violations).toEqual([]);
    key({ key: "ArrowDown" }, input());
    await nextTick();
    expect(input().getAttribute("aria-activedescendant")).toBe(document.querySelectorAll(".ui-palette__option")[1]?.id);
    key({ key: "ArrowDown" }, input());
    await nextTick();
    expect(document.querySelectorAll(".ui-palette__option")[0]?.getAttribute("aria-selected")).toBe("true");
    input().value = "settings";
    input().dispatchEvent(new Event("input"));
    await nextTick();
    expect(options()).toEqual(["Open settings"]);
    key({ key: "Enter" }, input());
    await flushPromises();
    expect(order).toEqual(["b:false"]);
  });

  it("says when nothing matches", async () => {
    palette([{ id: "a", label: "Open reports", run: () => undefined }]);
    await flushPromises();
    input().value = "zzz";
    input().dispatchEvent(new Event("input"));
    await nextTick();
    expect(options()).toEqual([]);
    expect(document.querySelector("[role=status]")?.textContent).toBe("No match yet. Try another word.");
  });
});

describe("UiShortcutsHelp", () => {
  it("lists the registered shortcuts by group as key caps and passes axe", async () => {
    const registry: ShortcutRegistry = createShortcuts({ mac: false });
    registry.register([
      { id: "p", keys: "mod+k", label: "Open the palette", group: "General", run: () => undefined },
      { id: "n", keys: "alt+n", label: "New item", group: "Items", run: () => undefined },
      { id: "x", keys: "x", label: "Hidden", when: () => false, run: () => undefined },
    ]);
    mountAttached(defineComponent({ setup: () => () => h(UiShortcutsHelp, { modelValue: true, registry }) }), { global: { plugins: [vuetify()] } });
    await flushPromises();
    const rows = [...document.querySelectorAll(".ui-shortcuts__row")].map((row) => row.textContent?.replace(/\s+/g, " ").trim());
    expect(rows).toEqual(["Open the paletteCtrl K", "New itemAlt N"]);
    expect([...document.querySelectorAll(".ui-shortcuts__heading")].map((h3) => h3.textContent)).toEqual(["General", "Items"]);
    expect((await axe.run(dialogAxeContext, axeOptions)).violations).toEqual([]);
  });

  it("says when nothing is registered", async () => {
    mountAttached(defineComponent({ setup: () => () => h(UiShortcutsHelp, { modelValue: true, registry: createShortcuts() }) }), { global: { plugins: [vuetify()] } });
    await flushPromises();
    expect(document.body.textContent).toContain("No shortcuts are registered.");
  });
});

describe("UiUserMenu", () => {
  const props = { name: "Alex Example", email: "alex@example.com", locales: [{ code: "en", label: "English" }, { code: "de", label: "Deutsch" }], page: { version: "1.0.0" } };
  const panel = (wrapper: ReturnType<typeof mountAttached>) => wrapper.find(".ui-usermenu__panel");

  it("shows initials, opens a panel with theme, language, versions and sign-out, and passes axe", async () => {
    const wrapper = mountAttached(UiUserMenu, { props });
    const button = wrapper.find("button.ui-usermenu__button");
    expect(wrapper.find(".ui-usermenu__initials").text()).toBe("AE");
    expect(button.attributes("aria-expanded")).toBe("false");
    // A disclosure (panel is a group), so no aria-haspopup promising a dialog or menu.
    expect(button.attributes("aria-haspopup")).toBeUndefined();
    expect(panel(wrapper).isVisible()).toBe(false);
    await button.trigger("click");
    expect(button.attributes("aria-expanded")).toBe("true");
    expect(panel(wrapper).isVisible()).toBe(true);
    expect(panel(wrapper).text()).toContain("alex@example.com");
    const switchers = panel(wrapper).findAll("button.ui-choice__button");
    expect(switchers.map((item) => item.attributes("aria-label"))).toEqual(["Theme: System", "Eng, Language: English"]);
    expect(panel(wrapper).find("select, input[type=radio]").exists()).toBe(false);
    expect(panel(wrapper).find(".ui-version-info").exists()).toBe(true);
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });

  it("emits sign-out and closes; hides the theme or language when not wanted", async () => {
    const wrapper = mountAttached(UiUserMenu, { props: { name: "Alex", themeSwitch: false } });
    await wrapper.find("button.ui-usermenu__button").trigger("click");
    expect(panel(wrapper).find(".ui-theme-switch").exists()).toBe(false);
    expect(panel(wrapper).find(".ui-language-switch").exists()).toBe(false);
    await wrapper.find(".ui-usermenu__signout").trigger("click");
    expect(wrapper.emitted("signOut")).toHaveLength(1);
    expect(panel(wrapper).isVisible()).toBe(false);
  });

  it("has the focus on its button when a Help row or an action runs, so a dialog can return it there", async () => {
    const seen: (Element | null)[] = [];
    const note = (): void => void seen.push(document.activeElement);
    const wrapper = mountAttached(UiUserMenu, { props: { ...props, onAbout: note, groups: [{ items: [{ label: "Export", onClick: note }] }] } });
    const button = wrapper.find("button.ui-usermenu__button");
    for (const row of ['[data-testid="usermenu-about"]', '[data-testid="usermenu-group"] button']) {
      await button.trigger("click");
      (wrapper.find(row).element as HTMLElement).focus(); // reason: the selectors name buttons
      await wrapper.find(row).trigger("click");
    }
    expect(seen).toEqual([button.element, button.element]);
    expect(panel(wrapper).isVisible()).toBe(false);
  });

  it("closes on Esc and gives focus back to the button, and on a click outside", async () => {
    const wrapper = mountAttached(UiUserMenu, { props });
    const button = wrapper.find("button.ui-usermenu__button");
    await button.trigger("click");
    (wrapper.find(".ui-usermenu__panel button.ui-choice__button").element as HTMLElement).focus();
    await wrapper.find(".ui-usermenu__panel button.ui-choice__button").trigger("keydown", { key: "Escape" });
    await nextTick();
    expect(panel(wrapper).isVisible()).toBe(false);
    expect(document.activeElement).toBe(button.element);
    await button.trigger("click");
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    await nextTick();
    expect(panel(wrapper).isVisible()).toBe(false);
  });

  it("says an update is available in words, shows the dot and the prompt, and emits reload", async () => {
    const wrapper = mountAttached(UiUserMenu, { props: { ...props, updateAvailable: true, updateVersion: "2.0.0" } });
    expect(wrapper.find(".ui-usermenu__dot").attributes("aria-hidden")).toBe("true");
    expect(wrapper.find("button.ui-usermenu__button").text()).toContain("Update available");
    await wrapper.find("button.ui-usermenu__button").trigger("click");
    expect(panel(wrapper).text()).toContain("Version 2.0.0");
    await panel(wrapper).find(".ui-update button").trigger("click");
    await flushPromises();
    expect(wrapper.emitted("reload")).toHaveLength(1);
    const photo = mountAttached(UiUserMenu, { props: { name: "Alex", avatarUrl: "/a.png" } });
    expect(photo.find("img.ui-usermenu__avatar").attributes("alt")).toBe("");
  });

  it("shows the initials when the avatar image fails to load, and tries a new URL again", async () => {
    const url = ref("/missing.png");
    const host = defineComponent({ setup: () => () => h(UiUserMenu, { name: "Alex Kim", avatarUrl: url.value }) });
    const photo = mountAttached(host);
    await photo.find("img.ui-usermenu__avatar").trigger("error");
    expect(photo.find("img").exists()).toBe(false);
    expect(photo.find(".ui-usermenu__initials").text()).toBe("AK");
    url.value = "/other.png";
    await nextTick();
    expect(photo.find("img.ui-usermenu__avatar").exists()).toBe(true);
    expect((await axe.run(photo.element, axeOptions)).violations).toEqual([]);
  });

  it("has the 44 px button, a phone-safe panel width and CSS variables to customize", async () => {
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const css = readFileSync(resolve(process.cwd(), "src/shell/shell.css"), "utf8");
    expect(css).toMatch(/\.ui-usermenu__button\s*{[^}]*min-width: 44px; min-height: 44px/);
    expect(css).toContain("calc(100vw - 3rem)");
    for (const name of ["--ui-usermenu-width", "--ui-usermenu-avatar", "--ui-usermenu-dot"]) expect(css).toContain(name);
  });

  describe("panel v2", () => {
    const full = {
      ...props,
      role: "Editor",
      updateAvailable: true,
      updateVersion: "2.0.0",
      access: { groups: ["Editors", "Reviewers"], permissions: ["orders.read", "orders.write", "users.read"] },
      onShortcuts: () => undefined,
      onAbout: () => undefined,
      onReport: () => undefined,
      shortcutsKeys: "?",
    };
    const open = async (extra: Record<string, unknown> = {}) => {
      const wrapper = mountAttached(UiUserMenu, { props: { ...full, ...extra } });
      await wrapper.find("button.ui-usermenu__button").trigger("click");
      return wrapper;
    };

    it("orders the sections: identity, access, account, preferences, help, versions, update, sign out", async () => {
      const wrapper = mountAttached(UiUserMenu, { props: full, slots: { account: "<a href='#a'>Profile</a>", footer: "<small>Foot</small>" } });
      await wrapper.find("button.ui-usermenu__button").trigger("click");
      const parts = [".ui-usermenu__who", "[data-testid=usermenu-access]", "a[href='#a']", ".ui-usermenu__prefs", ".ui-usermenu__help", ".ui-version-info", ".ui-update", ".ui-usermenu__signout", "small"];
      const nodes = parts.map((selector) => wrapper.find(selector).element);
      nodes.forEach((node, index) => {
        if (index > 0) expect(nodes[index - 1]?.compareDocumentPosition(node) ?? 0).toBe(Node.DOCUMENT_POSITION_FOLLOWING | (nodes[index - 1]?.contains(node) ? Node.DOCUMENT_POSITION_CONTAINED_BY : 0));
      });
      expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
    });

    it("shows the groups as chips and discloses the permissions list", async () => {
      const wrapper = await open();
      expect(wrapper.findAll(".ui-usermenu__chip").map((chip) => chip.text())).toEqual(["Editors", "Reviewers"]);
      const toggle = wrapper.find("[data-testid=usermenu-access] button");
      expect(toggle.text()).toBe("3 permissions");
      expect(toggle.attributes("aria-expanded")).toBe("false");
      const list = wrapper.find(".ui-usermenu__permissions");
      expect(list.isVisible()).toBe(false);
      await toggle.trigger("click");
      expect(toggle.attributes("aria-expanded")).toBe("true");
      expect(toggle.attributes("aria-controls")).toBe(list.attributes("id"));
      expect(list.isVisible()).toBe(true);
      expect(list.findAll("li").map((item) => item.text())).toEqual(["orders.read", "orders.write", "users.read"]);
      expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
    });

    it("says one permission in the singular and shows no access block without access", async () => {
      const one = await open({ access: { permissions: ["a.b"] } });
      expect(one.find("[data-testid=usermenu-access] button").text()).toBe("1 permission");
      expect(one.find(".ui-usermenu__chips").exists()).toBe(false);
      const none = await open({ access: undefined });
      expect(none.find("[data-testid=usermenu-access]").exists()).toBe(false);
    });

    it("emits shortcuts, about and report from the Help rows and closes the panel", async () => {
      const wrapper = await open();
      expect(wrapper.find("[data-testid=usermenu-shortcuts]").text()).toContain("Keyboard shortcuts");
      expect(wrapper.find("[data-testid=usermenu-shortcuts] kbd").text()).toBe("?");
      expect(wrapper.find("[data-testid=usermenu-about]").text()).toBe("About and version");
      expect(wrapper.find("[data-testid=usermenu-report]").text()).toBe("Report a problem");
      for (const name of ["shortcuts", "about", "report"]) {
        await wrapper.find("button.ui-usermenu__button").trigger("click");
        await wrapper.find(`[data-testid=usermenu-${name}]`).trigger("click");
        expect(wrapper.emitted(name)).toHaveLength(1);
        expect(panel(wrapper).isVisible()).toBe(false);
      }
    });

    it("shows a Help row only when its event is handled, and no Help block when none is", async () => {
      const some = await open({ onShortcuts: undefined, onReport: undefined });
      expect(some.findAll(".ui-usermenu__help button").map((row) => row.attributes("data-testid"))).toEqual(["usermenu-about"]);
      const none = await open({ onShortcuts: undefined, onReport: undefined, onAbout: undefined });
      expect(none.find(".ui-usermenu__help").exists()).toBe(false);
    });

    it("shows the name beside the avatar in the menu placement, not when compact, and opens upward by CSS", async () => {
      const menu = mountAttached(UiUserMenu, { props: { ...full, placement: "menu" } });
      expect(menu.classes()).toContain("ui-usermenu--menu");
      expect(menu.find(".ui-usermenu__label").text()).toBe("Alex Example");
      expect(menu.find("button.ui-usermenu__button").text()).toContain("Alex Example");
      const compact = mountAttached(UiUserMenu, { props: { ...full, placement: "menu", compact: true } });
      expect(compact.find(".ui-usermenu__label").exists()).toBe(false);
      expect(mountAttached(UiUserMenu, { props }).find(".ui-usermenu__label").exists()).toBe(false);
      const { readFileSync } = await import("node:fs");
      const { resolve } = await import("node:path");
      const css = readFileSync(resolve(process.cwd(), "src/shell/shell.css"), "utf8");
      expect(css).toMatch(/\.ui-usermenu--menu \.ui-usermenu__panel\s*{[^}]*inset-block-end: 100%/);
    });

    it("spans the width on a phone (CSS) and Esc inside the panel returns focus to the button", async () => {
      const { readFileSync } = await import("node:fs");
      const { resolve } = await import("node:path");
      const css = readFileSync(resolve(process.cwd(), "src/shell/shell.css"), "utf8");
      expect(css).toMatch(/@media \(max-width: 599px\)\s*{\s*\.ui-usermenu--bar \.ui-usermenu__panel\s*{[^}]*inset-inline: 0\.5rem; width: auto/);
      const wrapper = await open();
      const row = wrapper.find("[data-testid=usermenu-about]");
      (row.element as HTMLElement).focus();
      await row.trigger("keydown", { key: "Escape" });
      await nextTick();
      expect(panel(wrapper).isVisible()).toBe(false);
      expect(document.activeElement).toBe(wrapper.find("button.ui-usermenu__button").element);
    });

    it("renders divided link groups inside the disclosure, skips empty groups, supports external links and actions, and passes axe", async () => {
      const clicked = vi.fn();
      const wrapper = await open({
        groups: [
          {
            id: "account-links",
            label: "Account",
            items: [
              { id: "profile", label: "Profile", href: "#profile", onClick: clicked },
              { id: "action", label: "Switch workspace", onClick: clicked },
            ],
          },
          { id: "empty", label: "Empty", items: [] },
          {
            id: "docs",
            items: [{ id: "guide", label: "User guide", href: "https://example.com/guide", external: true }],
          },
        ],
      });
      const button = wrapper.find("button.ui-usermenu__button");
      expect(button.attributes("aria-haspopup")).toBeUndefined();
      expect(panel(wrapper).attributes("role")).toBe("group");
      const groups = wrapper.findAll("[data-testid=usermenu-group]");
      expect(groups).toHaveLength(2);
      expect(groups[0]?.attributes("role")).toBe("group");
      expect(groups[0]?.find(".ui-usermenu__heading").text()).toBe("Account");
      expect(groups[0]?.attributes("aria-labelledby")).toBe(groups[0]?.find(".ui-usermenu__heading").attributes("id"));
      expect(groups[1]?.attributes("role")).toBeUndefined();
      const ext = groups[1]?.find("a");
      expect(ext?.attributes("target")).toBe("_blank");
      expect(ext?.attributes("rel")).toBe("noopener noreferrer");
      expect(ext?.text()).toContain("(opens in a new tab)");
      expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
      const action = groups[0]?.find("button.ui-usermenu__link");
      (action?.element as HTMLElement | undefined)?.focus();
      await action?.trigger("click");
      await nextTick();
      expect(clicked).toHaveBeenCalledTimes(1);
      expect(panel(wrapper).isVisible()).toBe(false);
      expect(document.activeElement).toBe(button.element);
    });

    it("prevents default navigation for internal links with onClick unless modified, and leaves external links alone", async () => {
      const clicked = vi.fn();
      const wrapper = await open({
        groups: [
          {
            id: "links",
            items: [
              { id: "profile", label: "Profile", href: "/profile", onClick: clicked },
              { id: "guide", label: "Guide", href: "https://example.com/guide", external: true, onClick: clicked },
            ],
          },
        ],
      });
      const [profileLink, guideLink] = wrapper.findAll("[data-testid=usermenu-group] a");
      const plain = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 });
      profileLink?.element.dispatchEvent(plain);
      await nextTick();
      expect(plain.defaultPrevented).toBe(true);
      expect(clicked).toHaveBeenCalledTimes(1);
      expect(panel(wrapper).isVisible()).toBe(false);

      await wrapper.find("button.ui-usermenu__button").trigger("click");
      const modified = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0, ctrlKey: true });
      profileLink?.element.dispatchEvent(modified);
      await nextTick();
      expect(modified.defaultPrevented).toBe(false);
      expect(clicked).toHaveBeenCalledTimes(1);
      expect(panel(wrapper).isVisible()).toBe(false);

      await wrapper.find("button.ui-usermenu__button").trigger("click");
      const externalClick = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 });
      guideLink?.element.dispatchEvent(externalClick);
      await nextTick();
      expect(externalClick.defaultPrevented).toBe(false);
      expect(clicked).toHaveBeenCalledTimes(2);
      expect(panel(wrapper).isVisible()).toBe(false);
    });

    it("closes on Esc from inside a link group and returns focus to the button", async () => {
      const wrapper = await open({
        groups: [{ id: "links", label: "Links", items: [{ id: "a", label: "Settings", href: "#settings" }] }],
      });
      const link = wrapper.find("[data-testid=usermenu-group] a");
      (link.element as HTMLElement).focus();
      await link.trigger("keydown", { key: "Escape" });
      await nextTick();
      expect(panel(wrapper).isVisible()).toBe(false);
      expect(document.activeElement).toBe(wrapper.find("button.ui-usermenu__button").element);
    });

    it("neutralizes unsafe href schemes in link groups using safeHref", async () => {
      const wrapper = await open({
        groups: [
          {
            id: "unsafe",
            items: [
              { id: "js", label: "JS link", href: "javascript:alert(1)" },
              { id: "js-nl", label: "JS newline link", href: "java\nscript:alert(1)" },
              { id: "js-tab", label: "JS tab link", href: "java\tscript:alert(1)" },
              { id: "js-ctrl", label: "JS control link", href: "\u0001javascript:alert(1)" },
              { id: "data", label: "Data link", href: "data:text/html,<script>alert(1)</script>" },
              { id: "ok", label: "Safe link", href: "https://example.com/help" },
            ],
          },
        ],
      });
      const hrefs = wrapper.findAll("[data-testid=usermenu-group] a").map((link) => link.attributes("href"));
      expect(hrefs).toEqual(["#", "#", "#", "#", "#", "https://example.com/help"]);
    });
  });
});

describe("page footer slot", () => {
  it("renders the footer under the body, and under a state placeholder", async () => {
    const wrapper = mountAttached(UiPageList, { props: { title: "Items", status: "ready" }, slots: { default: "<p>Body</p>", footer: "Total 3" } });
    expect(wrapper.find(".ui-page__footer").text()).toBe("Total 3");
    const empty = mountAttached(UiPageList, { props: { title: "Items", status: "empty" }, slots: { footer: "Total 0" } });
    expect(empty.find(".ui-page__footer").text()).toBe("Total 0");
    const without = mountAttached(UiPageList, { props: { title: "Items", status: "ready" } });
    expect(without.find(".ui-page__footer").exists()).toBe(false);
  });
});
