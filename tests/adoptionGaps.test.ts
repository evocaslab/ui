// Gaps found when a consumer app swapped its local copies for the kit (B-261215-ui-gaps-from-hq-web-adopt).
import { flushPromises } from "@vue/test-utils";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import axe from "axe-core";
import { defineComponent, h, nextTick, provide, shallowRef, type VNode } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VDialog, VTextField } from "vuetify/components";

import {
  UiBrand,
  UiColumnsMenu,
  UiCommandPalette,
  UiConfirmDialog,
  UiListState,
  UiRelativeTime,
  UiStepUpDialog,
  UiUpdatePrompt,
  UiVersionInfo,
  shortDate,
  uiRelativeTimeDefaultsKey,
} from "../src";
import { axeOptions, cleanup, mountAttached, vuetify } from "./helpers";

const global = { plugins: [vuetify()] };
const q = <T extends HTMLElement>(selector: string): T | null => document.body.querySelector<T>(selector);

beforeEach(() => {
  HTMLElement.prototype.setPointerCapture = () => undefined;
  HTMLElement.prototype.hasPointerCapture = () => false;
  HTMLElement.prototype.releasePointerCapture = () => undefined;
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("UiConfirmDialog with fields", () => {
  async function opened(slot: () => VNode | null, extra: Record<string, unknown> = {}) {
    const props = shallowRef<Record<string, unknown>>({ modelValue: true, title: "Change?", ...extra });
    const wrapper = mountAttached(defineComponent({ setup: () => () => h(UiConfirmDialog, { modelValue: true, ...props.value }, { default: slot }) }), { global });
    await flushPromises();
    // jsdom runs no transition, so Vuetify's `after-enter` is sent by hand.
    wrapper.findComponent(VDialog).vm.$emit("after-enter");
    await flushPromises();
    return {
      set: async (patch: Record<string, unknown>): Promise<void> => {
        props.value = { ...props.value, ...patch };
        await flushPromises();
      },
    };
  }

  it("leaves the focus on a slot field with autofocus, also in a destructive question", async () => {
    await opened(() => h("input", { autofocus: true, "aria-label": "Reason", "data-testid": "reason" }), { destructive: true });
    expect(document.activeElement).toBe(q("[data-testid=reason]"));
  });

  it("finds the input of a Vuetify field with autofocus", async () => {
    await opened(() => h(VTextField, { autofocus: true, label: "Reason" }));
    expect(document.activeElement?.tagName).toBe("INPUT");
  });

  it("still focuses the answer button when no field asks for the focus", async () => {
    await opened(() => h("input", { "aria-label": "Note" }));
    expect(document.activeElement).toBe(q("[data-testid=confirm-ok]"));
  });

  it("shows the unsaved badge on the title when unsaved", async () => {
    const dialog = await opened(() => null, { unsaved: true });
    expect(q("[data-testid=dialog-unsaved]")).not.toBeNull();
    await dialog.set({ unsaved: false });
    expect(q("[data-testid=dialog-unsaved]")).toBeNull();
  });

  it("scrolls a new error into view", async () => {
    const seen: string[] = [];
    HTMLElement.prototype.scrollIntoView = function (this: HTMLElement) {
      seen.push(this.dataset["testid"] ?? "");
    };
    const dialog = await opened(() => null);
    expect(seen).toEqual([]);
    await dialog.set({ error: "Not allowed." });
    await dialog.set({ error: "Still not allowed." });
    expect(seen).toEqual(["confirm-error", "confirm-error"]);
    Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
  });
});

describe("UiUpdatePrompt text", () => {
  it("keeps a space between the sentence and the version", () => {
    const wrapper = mountAttached(UiUpdatePrompt, { props: { available: true, version: "1.1.0" } });
    expect(wrapper.get(".ui-update__text").element.textContent).toBe("A new version is available. Version 1.1.0");
  });
});

describe("UiRelativeTime", () => {
  const now = Date.parse("2026-11-02T12:00:00Z");
  const value = "2026-10-12T23:30:00Z";
  const make = (props: Record<string, unknown> = {}) => mountAttached(UiRelativeTime, { props: { value, locale: "en", ...props } });

  it("writes the short date in timeZone", () => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
    expect(make({ absoluteAfterDays: 7, timeZone: "UTC" }).get("time").text()).toBe("Oct 12");
    expect(make({ absoluteAfterDays: 7, timeZone: "Asia/Tokyo" }).get("time").text()).toBe("Oct 13");
    expect(shortDate("2025-12-31T23:30:00Z", "en", { now, timeZone: "Asia/Tokyo" })).toBe("Jan 1");
  });

  it("prevents the default of a plain click, so a tap inside a link does not follow it", () => {
    const time = make().get("time").element;
    const plain = new MouseEvent("click", { bubbles: true, cancelable: true });
    time.dispatchEvent(plain);
    expect(plain.defaultPrevented).toBe(true);
    const newTab = new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true });
    time.dispatchEvent(newTab);
    expect(newTab.defaultPrevented).toBe(false);
  });

  it("puts the bubble in the top layer and flips it above when there is no room below", async () => {
    const shown = vi.fn();
    const wrapper = make();
    const bubble = wrapper.get<HTMLElement>(".ui-tooltip__bubble").element;
    bubble.showPopover = shown;
    bubble.hidePopover = vi.fn();
    expect(bubble.getAttribute("popover")).toBe("manual");
    Object.defineProperty(bubble, "offsetHeight", { value: 40 });
    Object.defineProperty(bubble, "offsetWidth", { value: 100 });
    vi.spyOn(wrapper.get<HTMLElement>("time").element, "getBoundingClientRect").mockReturnValue(
      new DOMRect(2000, window.innerHeight - 20, 50, 16),
    );
    await wrapper.get("time").trigger("keydown", { key: "Enter" });
    await flushPromises();
    expect(shown).toHaveBeenCalled();
    expect(wrapper.get(".ui-tooltip").classes()).toContain("ui-tooltip--top");
    expect(bubble.style.left).toBe(`${String(window.innerWidth - 100 - 8)}px`);
    const result = await axe.run(wrapper.element as HTMLElement, axeOptions);
    expect(result.violations).toEqual([]);
  });

  it("takes app-wide defaults by provide, and a prop wins over them", () => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
    const app = (props: Record<string, unknown>) =>
      mountAttached(
        defineComponent({
          setup() {
            provide(uiRelativeTimeDefaultsKey, { locale: "en", timeZone: "Asia/Tokyo", absoluteAfterDays: 7, empty: "never" });
            return () => h(UiRelativeTime, props);
          },
        }),
      );
    expect(app({ value }).get("time").text()).toBe("Oct 13");
    expect(app({ value, timeZone: "UTC" }).get("time").text()).toBe("Oct 12");
    expect(app({ value: null }).text()).toBe("never");
  });
});

describe("UiColumnsMenu panel", () => {
  const columns = [
    { key: "a", label: "A" },
    { key: "b", label: "B" },
  ];

  it("floats over the page wherever the menu stands", () => {
    const css = readFileSync(resolve(process.cwd(), "src/lists/lists.css"), "utf8");
    expect(css).toMatch(/\.ui-columns\.ui-list__pop > div \{[^}]*position: absolute/u);
  });

  it("opens toward the start when it would leave the window", async () => {
    const wrapper = mountAttached(UiColumnsMenu, { props: { columns, modelValue: ["a"] } });
    const details = wrapper.get<HTMLDetailsElement>("details");
    const panel = wrapper.get<HTMLElement>("details > div").element;
    const rect = vi.spyOn(panel, "getBoundingClientRect").mockReturnValue(new DOMRect(window.innerWidth - 50, 0, 200, 100));
    details.element.open = true;
    await details.trigger("toggle");
    await nextTick();
    expect(details.attributes("data-align")).toBe("end");
    details.element.open = false;
    await details.trigger("toggle");
    rect.mockReturnValue(new DOMRect(10, 0, 200, 100));
    details.element.open = true;
    await details.trigger("toggle");
    await nextTick();
    expect(details.attributes("data-align")).toBeUndefined();
  });
});

describe("UiListState content", () => {
  const slots = { default: () => h("button", { type: "button" }, "Row") };

  it("shows the default slot when ready and covers it while reloading", async () => {
    const reloading = shallowRef(false);
    const wrapper = mountAttached(defineComponent({ setup: () => () => h(UiListState, { status: "ready", reloading: reloading.value }, slots) }));
    const row = wrapper.get("button").element;
    expect(wrapper.find(".ui-busy__cover").exists()).toBe(false);
    // The cover comes only after 300 ms, so a fast refresh never flashes it.
    vi.useFakeTimers();
    reloading.value = true;
    await nextTick();
    expect(wrapper.find(".ui-busy__cover").exists()).toBe(false);
    vi.advanceTimersByTime(300);
    vi.useRealTimers();
    await nextTick();
    expect(wrapper.get(".ui-busy__cover").text()).toBe("Refreshing…");
    expect(wrapper.get("button").element).toBe(row);
    expect(row.parentElement?.hasAttribute("inert")).toBe(true);
    const result = await axe.run(wrapper.element as HTMLElement, axeOptions);
    expect(result.violations).toEqual([]);
  });

  it("does not show the content in another state, and renders nothing when ready without a slot", () => {
    expect(mountAttached(UiListState, { props: { status: "empty" }, slots }).find("button").exists()).toBe(false);
    expect(mountAttached(UiListState, { props: { status: "ready" } }).text()).toBe("");
  });
});

describe("smaller gaps", () => {
  it("UiVersionInfo adds the app's own rows", () => {
    const wrapper = mountAttached(UiVersionInfo, { props: { extra: [{ label: "Commit", value: "abc1234" }] } });
    expect(wrapper.get("[data-row=extra-0] dt").text()).toBe("Commit");
    expect(wrapper.get("[data-row=extra-0] dd").text()).toBe("abc1234");
  });

  it("UiStepUpDialog takes a title, an intro and a slot", async () => {
    mountAttached(UiStepUpDialog, {
      props: { modelValue: true, title: "Delete the key?", intro: "It cannot be undone." },
      slots: { default: () => h("p", { "data-testid": "extra" }, "Key 1") },
      global,
    });
    await flushPromises();
    const dialog = q("[data-testid=form-dialog]");
    expect(dialog?.textContent).toContain("Delete the key?");
    expect(dialog?.textContent).toContain("It cannot be undone.");
    expect(q("[data-testid=extra]")?.textContent).toBe("Key 1");
  });

  it("UiBrand can name its logo and stack the tagline", async () => {
    const wrapper = mountAttached(UiBrand, {
      props: { name: "App", tagline: "Line", logoLabel: "Status: running", stacked: true },
      slots: { logo: () => h("svg") },
    });
    const logo = wrapper.get(".ui-brand__logo");
    expect(logo.attributes("role")).toBe("img");
    expect(logo.attributes("aria-label")).toBe("Status: running");
    expect(logo.attributes("aria-hidden")).toBeUndefined();
    expect(wrapper.classes()).toContain("ui-brand--stacked");
    const result = await axe.run(wrapper.element as HTMLElement, axeOptions);
    expect(result.violations).toEqual([]);
  });

  it("UiCommandPalette has a footer slot", async () => {
    mountAttached(UiCommandPalette, { props: { modelValue: true, commands: [] }, slots: { footer: () => h("p", { "data-testid": "foot" }, "Tips") }, global });
    await flushPromises();
    expect(q("[data-testid=foot]")?.textContent).toBe("Tips");
  });
});
