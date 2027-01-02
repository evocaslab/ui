import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { readFileSync } from "node:fs";
import { resolve as resolvePath } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { type PinAccess, type PinsStore, UiPinnedLinks, usePins } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

afterEach(cleanup);

const LABELS: Record<string, string> = { orders: "Orders", reports: "Reports", users: "Users", old: "Old page" };

function memoryStore(locations: string[]): PinsStore & { saved: string[][] } {
  const saved: string[][] = [];
  return {
    saved,
    read: () => locations.map((location) => ({ location })),
    write: (list) => {
      saved.push(list.map((pin) => pin.location));
    },
  };
}

function mountBar(locations: string[], isAccessible?: (location: string) => PinAccess | Promise<PinAccess>) {
  const store = memoryStore(locations);
  const pins = usePins(store);
  const wrapper = mountAttached(UiPinnedLinks, {
    props: { pins, resolve: (location: string) => `/${location}`, labelOf: (location: string) => LABELS[location] ?? location, isAccessible, current: "reports" },
  });
  return { wrapper, pins, store };
}

const chips = (wrapper: ReturnType<typeof mountBar>["wrapper"]): string[] => wrapper.findAll(".ui-pins__link").map((chip) => chip.text());

describe("UiPinnedLinks", () => {
  it("shows the pins in order as links, marks the current page and passes axe", async () => {
    const { wrapper } = mountBar(["orders", "reports"]);
    await flushPromises();
    expect(wrapper.get("nav").attributes("aria-label")).toBe("Pinned pages");
    expect(chips(wrapper)).toEqual(["Orders", "Reports"]);
    const links = wrapper.findAll("a.ui-pins__link");
    expect(links.map((link) => link.attributes("href"))).toEqual(["/orders", "/reports"]);
    expect(links[1]?.attributes("aria-current")).toBe("page");
    const results = await axe.run(wrapper.element, axeOptions);
    expect(results.violations).toEqual([]);
  });

  it("steps between the pin links with the arrow keys, Home and End", async () => {
    const { wrapper } = mountBar(["orders", "reports", "users"]);
    await flushPromises();
    const links = wrapper.findAll("a.ui-pins__link");
    (links[0]?.element as HTMLElement).focus();
    await links[0]?.trigger("keydown", { key: "ArrowDown" });
    expect(document.activeElement).toBe(links[1]?.element);
    await links[1]?.trigger("keydown", { key: "End" });
    expect(document.activeElement).toBe(links[2]?.element);
    await links[2]?.trigger("keydown", { key: "ArrowUp" });
    expect(document.activeElement).toBe(links[1]?.element);
    await links[1]?.trigger("keydown", { key: "Home" });
    expect(document.activeElement).toBe(links[0]?.element);
  });

  it("leaves Enter to the link, so it opens the page", async () => {
    const { wrapper } = mountBar(["orders", "reports"]);
    await flushPromises();
    const event = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
    wrapper.get("a.ui-pins__link").element.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });

  it("moves a pin through its menu, writes the store and keeps focus on the moved chip", async () => {
    const { wrapper, store } = mountBar(["orders", "reports", "users"]);
    await flushPromises();
    const later = wrapper.get('[data-pin="orders"] [data-move="later"]');
    expect(wrapper.get('[data-pin="orders"] [data-move="earlier"]').attributes("aria-disabled")).toBe("true");
    await later.trigger("click");
    await flushPromises();
    expect(chips(wrapper)).toEqual(["Reports", "Orders", "Users"]);
    expect(store.saved.at(-1)).toEqual(["reports", "orders", "users"]);
    expect(document.activeElement).toBe(wrapper.get('[data-pin="orders"] [data-move="later"]').element);
  });

  it("renames on Enter, cancels on Escape, and an empty name goes back to the page's", async () => {
    const { wrapper, pins } = mountBar(["orders"]);
    await flushPromises();
    await wrapper.get('[data-pin="orders"] .ui-pins__menu button').trigger("click");
    const input = wrapper.get("input");
    expect(input.attributes("aria-label")).toBe("New name for Orders");
    await input.setValue("My orders");
    await input.trigger("keydown", { key: "Enter" });
    await flushPromises();
    expect(chips(wrapper)).toEqual(["My orders"]);
    expect(document.activeElement).toBe(wrapper.get("a.ui-pins__link").element);
    await wrapper.get('[data-pin="orders"] .ui-pins__menu button').trigger("click");
    await wrapper.get("input").setValue("Ignored");
    await wrapper.get("input").trigger("keydown", { key: "Escape" });
    expect(chips(wrapper)).toEqual(["My orders"]);
    pins.rename("orders", "");
    await flushPromises();
    expect(chips(wrapper)).toEqual(["Orders"]);
  });

  it("unpins and moves focus to the next pin's menu", async () => {
    const { wrapper, store } = mountBar(["orders", "reports"]);
    await flushPromises();
    await wrapper.get('[data-pin="orders"] .ui-list__btn--danger').trigger("click");
    await flushPromises();
    expect(chips(wrapper)).toEqual(["Reports"]);
    expect(store.saved.at(-1)).toEqual(["reports"]);
    expect(document.activeElement).toBe(wrapper.get('[data-pin="reports"] summary').element);
  });

  it("hides a forbidden pin, greys a gone one, and removes only the gone ones when asked", async () => {
    const access: Record<string, PinAccess> = { orders: "ok", users: "forbidden", old: "gone" };
    const { wrapper, store } = mountBar(["orders", "users", "old"], async (location) => access[location] ?? "ok");
    expect(wrapper.find("nav").exists()).toBe(false);
    await flushPromises();
    expect(chips(wrapper)).toEqual(["Orders", "Old page (Old page can no longer open)"]);
    expect(wrapper.find('[data-pin="old"] a').exists()).toBe(false);
    expect(wrapper.find('[data-pin="old"] .ui-pins__menu button:not([data-move]):not(.ui-list__btn--danger)').exists()).toBe(false);
    expect(store.saved).toEqual([]);
    const notice = wrapper.get(".ui-pins__notice");
    expect(notice.text()).toContain("Pins that can no longer open: 1");
    await notice.get("button").trigger("click");
    await flushPromises();
    expect(store.saved.at(-1)).toEqual(["orders", "users"]);
    expect(wrapper.find(".ui-pins__notice").exists()).toBe(false);
  });

  it("names each menu by its pin and closes it on Escape with focus back on the menu button", async () => {
    const { wrapper } = mountBar(["orders"]);
    await flushPromises();
    const details = wrapper.get<HTMLDetailsElement>("details");
    const summary = details.get("summary");
    expect(summary.attributes("aria-label")).toBe("Options: Orders");
    details.element.open = true;
    await details.get("button").trigger("keydown", { key: "Escape" });
    expect(details.element.open).toBe(false);
    expect(document.activeElement).toBe(summary.element);
  });

  it("collapses to one button named by the current pin, closes on Escape and passes axe", async () => {
    const store = memoryStore(["orders", "reports"]);
    const pins = usePins(store);
    const wrapper = mountAttached(UiPinnedLinks, {
      props: { pins, resolve: (location: string) => `/${location}`, labelOf: (location: string) => LABELS[location] ?? location, current: "reports", compact: true },
    });
    await flushPromises();
    const outer = wrapper.get<HTMLDetailsElement>("details.ui-pins__collapse");
    const button = outer.get(":scope > summary");
    expect(button.text()).toContain("Reports");
    expect(chips(wrapper)).toEqual(["Orders", "Reports"]);
    outer.element.open = true;
    // An open item menu takes Escape first; the list stays open.
    const menu = wrapper.get<HTMLDetailsElement>('[data-pin="orders"] details');
    menu.element.open = true;
    await menu.get("button").trigger("keydown", { key: "Escape" });
    expect(menu.element.open).toBe(false);
    expect(outer.element.open).toBe(true);
    await outer.get("a").trigger("keydown", { key: "Escape" });
    expect(outer.element.open).toBe(false);
    expect(document.activeElement).toBe(button.element);
    const results = await axe.run(wrapper.element, axeOptions);
    expect(results.violations).toEqual([]);
  });

  it("is not collapsed by default where there is no media query, and keeps a 44 px collapsed button", () => {
    const { wrapper } = mountBar(["orders"]);
    expect(wrapper.find(".ui-pins__collapse").exists()).toBe(false);
    const css = readFileSync(resolvePath(process.cwd(), "src/pinnedLinks.css"), "utf8");
    expect(css).toMatch(/\.ui-pins__collapse-btn \{[^}]*min-height: 44px/);
  });

  it("gives the current pin a forced-colours rule", () => {
    const css = readFileSync(resolvePath(process.cwd(), "src/pinnedLinks.css"), "utf8");
    expect(css).toMatch(/@media \(forced-colors: active\)[\s\S]*aria-current="page"[\s\S]*SelectedItem/);
  });
});
