// The hidden menu's hover and focus reveal (B-261203-ui-nav-hover-reveal-mode): timing with fake timers, keyboard, touch, axe.
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick } from "vue";

import { defineNav, UiAppShell, UiNav } from "../src";
import { REVEAL_DELAYS, revealDelaysKey } from "../src/shell/navReveal";
import { axeOptions, cleanup, mountAttached } from "./helpers";

const groups = defineNav([{ id: "g", label: "Work", items: [{ id: "a", label: "Alpha", to: "/a" }] }]);

function mountShell(delays?: { open: number; close: number }) {
  return mountAttached(
    defineComponent({
      render: () =>
        h(UiAppShell, { title: "T", menu: "hidden", path: "/a" }, {
          brand: () => h("span", "Brand"),
          nav: ({ collapsed }: { collapsed: boolean }) => h(UiNav, { groups, url: "/a", label: "Main", collapsed }),
          default: () => h("p", "Content"),
        }),
    }),
    delays === undefined ? {} : { global: { provide: { [revealDelaysKey as symbol]: delays } } },
  );
}
const pointer = (type: string, pointerType = "mouse"): Event => Object.assign(new Event(type, { bubbles: false }), { pointerType });

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "", addEventListener() {}, removeEventListener() {} }));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("hidden menu reveal", () => {
  it("opens 150 ms after the pointer reaches the icon and closes 300 ms after it leaves", async () => {
    const wrapper = mountShell();
    const button = wrapper.get("[data-testid=shell-menu-open]").element;
    button.dispatchEvent(pointer("pointerenter"));
    await vi.advanceTimersByTimeAsync(REVEAL_DELAYS.open - 1);
    expect(wrapper.find(".ui-shell__rail").exists()).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(wrapper.find(".ui-shell__rail").exists()).toBe(true);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(button.getAttribute("aria-controls")).toBe(wrapper.get(".ui-shell__rail").attributes("id"));
    expect(wrapper.get(".ui-shell__main").attributes("inert")).toBeUndefined();
    button.dispatchEvent(pointer("pointerleave"));
    await vi.advanceTimersByTimeAsync(REVEAL_DELAYS.close - 1);
    expect(wrapper.find(".ui-shell__rail").exists()).toBe(true);
    await vi.advanceTimersByTimeAsync(1);
    expect(wrapper.find(".ui-shell__rail").exists()).toBe(false);
  });

  it("a pointer that leaves before the open delay opens nothing", async () => {
    const wrapper = mountShell();
    const button = wrapper.get("[data-testid=shell-menu-open]").element;
    button.dispatchEvent(pointer("pointerenter"));
    await vi.advanceTimersByTimeAsync(100);
    button.dispatchEvent(pointer("pointerleave"));
    await vi.advanceTimersByTimeAsync(1000);
    expect(wrapper.find(".ui-shell__rail").exists()).toBe(false);
  });

  it("moving from the icon into the panel keeps it open", async () => {
    const wrapper = mountShell();
    const button = wrapper.get("[data-testid=shell-menu-open]").element;
    button.dispatchEvent(pointer("pointerenter"));
    await vi.advanceTimersByTimeAsync(REVEAL_DELAYS.open);
    button.dispatchEvent(pointer("pointerleave"));
    await vi.advanceTimersByTimeAsync(REVEAL_DELAYS.close - 50);
    wrapper.get(".ui-shell__rail").element.dispatchEvent(pointer("pointerenter"));
    await vi.advanceTimersByTimeAsync(2000);
    expect(wrapper.find(".ui-shell__rail").exists()).toBe(true);
    wrapper.get(".ui-shell__rail").element.dispatchEvent(pointer("pointerleave"));
    await vi.advanceTimersByTimeAsync(REVEAL_DELAYS.close);
    expect(wrapper.find(".ui-shell__rail").exists()).toBe(false);
  });

  it("takes its delays from the injected values", async () => {
    const wrapper = mountShell({ open: 10, close: 20 });
    wrapper.get("[data-testid=shell-menu-open]").element.dispatchEvent(pointer("pointerenter"));
    await vi.advanceTimersByTimeAsync(10);
    expect(wrapper.find(".ui-shell__rail").exists()).toBe(true);
  });

  it("touch has no hover: pointerenter does nothing, a tap toggles", async () => {
    const wrapper = mountShell();
    const button = wrapper.get("[data-testid=shell-menu-open]");
    button.element.dispatchEvent(pointer("pointerenter", "touch"));
    await vi.advanceTimersByTimeAsync(1000);
    expect(wrapper.find(".ui-shell__rail").exists()).toBe(false);
    await button.trigger("click");
    expect(wrapper.find(".ui-shell__rail").exists()).toBe(true);
    button.element.dispatchEvent(pointer("pointerleave", "touch"));
    await vi.advanceTimersByTimeAsync(1000);
    expect(wrapper.find(".ui-shell__rail").exists()).toBe(true);
    await button.trigger("click");
    expect(wrapper.find(".ui-shell__rail").exists()).toBe(false);
  });

  it("a click opened panel stays open when the pointer leaves", async () => {
    const wrapper = mountShell();
    const button = wrapper.get("[data-testid=shell-menu-open]");
    await button.trigger("click");
    button.element.dispatchEvent(pointer("pointerleave"));
    await vi.advanceTimersByTimeAsync(2000);
    expect(wrapper.find(".ui-shell__rail").exists()).toBe(true);
  });

  it("keyboard focus opens it at once, Enter keeps it open and moves in, Escape closes and returns to the icon", async () => {
    const wrapper = mountShell();
    const button = wrapper.get("[data-testid=shell-menu-open]");
    (button.element as HTMLElement).focus();
    await nextTick();
    expect(wrapper.find(".ui-shell__rail").exists()).toBe(true);
    expect(document.activeElement).toBe(button.element);
    await button.trigger("click"); // Enter or Space on a button is a click
    await nextTick();
    expect(wrapper.find(".ui-shell__rail").exists()).toBe(true);
    expect(wrapper.get(".ui-shell__rail").element.contains(document.activeElement)).toBe(true);
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await nextTick();
    await nextTick();
    expect(wrapper.find(".ui-shell__rail").exists()).toBe(false);
    expect(document.activeElement).toBe(button.element); // the focus given back does not reopen the panel
  });

  it("focus that leaves the icon for the page closes a panel the focus opened", async () => {
    const wrapper = mountShell();
    const button = wrapper.get("[data-testid=shell-menu-open]");
    (button.element as HTMLElement).focus();
    await nextTick();
    expect(wrapper.find(".ui-shell__rail").exists()).toBe(true);
    (wrapper.get(".ui-shell__main").element as HTMLElement).focus();
    await nextTick();
    expect(wrapper.find(".ui-shell__rail").exists()).toBe(false);
  });

  it("a press outside closes it, a press inside does not", async () => {
    const wrapper = mountShell();
    await wrapper.get("[data-testid=shell-menu-open]").trigger("click");
    wrapper.get(".ui-nav__link").element.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    await nextTick();
    expect(wrapper.find(".ui-shell__rail").exists()).toBe(true);
    wrapper.get(".ui-shell__main").element.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    await nextTick();
    expect(wrapper.find(".ui-shell__rail").exists()).toBe(false);
  });

  it("passes axe with the panel revealed", async () => {
    const wrapper = mountShell();
    vi.useRealTimers();
    await wrapper.get("[data-testid=shell-menu-open]").trigger("click");
    expect((await axe.run(wrapper.element, { rules: { ...axeOptions.rules, "color-contrast": { enabled: false } } })).violations).toEqual([]);
  });
});
