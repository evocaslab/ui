// Built-in practice tests of UiScreenGuide: the guide renders, hiding is remembered per screen, focus follows the
// change (Hide -> show button, show button -> guide), and axe finds nothing in either state.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { flushPromises, mount } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createSSRApp, nextTick } from "vue";
import { renderToString } from "vue/server-renderer";

import { UiScreenGuide, uiShellConfigKey } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

// Tests without a `storage` prop use the real (jsdom) localStorage: start each one from an empty one.
afterEach(() => {
  cleanup();
  localStorage.clear();
});

const css = readFileSync(resolve(process.cwd(), "src/screenGuide.css"), "utf8");

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

const STEPS = ["Find a row with the search box.", "Open it to see the details.", "Save your changes."];

function guide(props: Record<string, unknown> = {}, options: Record<string, unknown> = {}) {
  return mountAttached(UiScreenGuide, { props: { screen: "orders", title: "Working with orders", steps: STEPS, ...props }, ...options });
}
type Guide = ReturnType<typeof guide>;
const panel = (wrapper: Guide) => wrapper.find("section");
const showButton = (wrapper: Guide) => wrapper.find("button.ui-guide__show");
const hideButton = (wrapper: Guide) => wrapper.get("button.ui-guide__hide");

describe("UiScreenGuide", () => {
  it("renders the title, the steps in order and the link, as a region named by the title", () => {
    const wrapper = guide({ href: "/help" });
    const section = panel(wrapper);
    expect(section.exists()).toBe(true);
    const titleId = section.attributes("aria-labelledby");
    expect(titleId).toBeTruthy();
    expect(wrapper.get(`[id="${String(titleId)}"]`).text()).toBe("Working with orders");
    expect(wrapper.findAll("ol li").map((item) => item.text())).toEqual(STEPS);
    expect(wrapper.get("a").attributes("href")).toBe("/help");
    expect(wrapper.get("a").text()).toBe("Read the full guide");
  });

  it("has no link without href or the link slot, and the slot replaces the default link", () => {
    expect(guide().find("a").exists()).toBe(false);
    cleanup();
    const slotted = guide({}, { slots: { link: "<a href='#/more'>More help</a>" } });
    expect(slotted.get("a").text()).toBe("More help");
  });

  it("has no accessibility violations (axe), shown and hidden", async () => {
    const wrapper = guide({ href: "/help" });
    expect((await axe.run(wrapper.element as HTMLElement, axeOptions)).violations).toEqual([]);
    await hideButton(wrapper).trigger("click");
    await flushPromises();
    expect((await axe.run(wrapper.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("names Hide after the guide, starting with its visible word", () => {
    const button = hideButton(guide());
    expect(button.text()).toBe("Hide");
    expect(button.attributes("aria-label")).toBe("Hide the guide: Working with orders");
  });

  it("moves focus to the show button on Hide and to the guide on show (keyboard)", async () => {
    const wrapper = guide();
    const hide = hideButton(wrapper).element as HTMLButtonElement;
    hide.focus();
    hide.click();
    await flushPromises();
    expect(panel(wrapper).exists()).toBe(false);
    const show = showButton(wrapper);
    expect(show.text()).toBe("Show the guide");
    expect(document.activeElement).toBe(show.element);
    (show.element as HTMLButtonElement).click();
    await flushPromises();
    expect(document.activeElement).toBe(panel(wrapper).element);
    expect(panel(wrapper).attributes("tabindex")).toBe("-1");
  });

  it("emits hide and show", async () => {
    const wrapper = guide();
    await hideButton(wrapper).trigger("click");
    await showButton(wrapper).trigger("click");
    expect(Object.keys(wrapper.emitted())).toEqual(expect.arrayContaining(["hide", "show"]));
  });

  it("keeps the choice per screen in storage, so another screen still shows its guide", async () => {
    const storage = memoryStorage();
    const first = guide({ storage });
    await hideButton(first).trigger("click");
    expect(storage.data.get("ui.guide.v1.orders")).toBe("hidden");
    cleanup();
    const again = guide({ storage });
    await nextTick();
    expect(panel(again).exists()).toBe(false);
    cleanup();
    expect(panel(guide({ storage, screen: "customers" })).exists()).toBe(true);
  });

  it("shows again on the next visit after show, and puts the prefix in front of the key", async () => {
    const storage = memoryStorage({ "app.ui.guide.v1.orders": "hidden" });
    const wrapper = guide({ storage, prefix: "app." });
    await nextTick();
    await showButton(wrapper).trigger("click");
    expect(storage.data.get("app.ui.guide.v1.orders")).toBe("shown");
    cleanup();
    expect(panel(guide({ storage, prefix: "app." })).exists()).toBe(true);
  });

  it("reads the new screen's choice when the screen prop changes", async () => {
    const storage = memoryStorage({ "ui.guide.v1.customers": "hidden" });
    const wrapper = mount(UiScreenGuide, { props: { screen: "orders", title: "Working with orders", steps: STEPS, storage } });
    expect(wrapper.find("section").exists()).toBe(true);
    await wrapper.setProps({ screen: "customers" });
    expect(wrapper.find("section").exists()).toBe(false);
    wrapper.unmount();
  });

  it("drops a hidden screen's guide only for that screen", async () => {
    const storage = memoryStorage({ "ui.guide.v1.customers": "hidden" });
    const wrapper = guide({ storage, screen: "customers" });
    await nextTick();
    expect(panel(wrapper).exists()).toBe(false);
  });

  it("renders the guide on the server without touching storage, then hydrates and applies a hidden choice", async () => {
    const getItem = vi.fn((): string | null => "hidden");
    const storage = { getItem, setItem: (): void => undefined };
    const props = { screen: "orders", title: "Working with orders", steps: STEPS, storage };
    const html = await renderToString(createSSRApp(UiScreenGuide, props));
    expect(html).toContain("ui-guide__panel");
    expect(getItem).not.toHaveBeenCalled();

    const host = document.createElement("div");
    host.innerHTML = html;
    document.body.append(host);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const app = createSSRApp(UiScreenGuide, props);
    app.mount(host);
    await nextTick();
    expect(warn.mock.calls.filter(([message]) => String(message).includes("Hydration"))).toEqual([]);
    expect(host.querySelector("section")).toBeNull();
    expect(host.querySelector("button.ui-guide__show")).not.toBeNull();
    app.unmount();
    host.remove();
    warn.mockRestore();
  });

  it("shows the guide when storage holds an unknown value or refuses access", () => {
    expect(panel(guide({ storage: memoryStorage({ "ui.guide.v1.orders": "maybe" }) })).exists()).toBe(true);
    cleanup();
    const refusing = {
      getItem: (): string | null => {
        throw new Error("blocked");
      },
      setItem: (): void => {
        throw new Error("blocked");
      },
    };
    const wrapper = guide({ storage: refusing });
    expect(panel(wrapper).exists()).toBe(true);
    expect(() => (hideButton(wrapper).element as HTMLButtonElement).click()).not.toThrow();
  });

  it("takes its texts from uiShellConfigKey", () => {
    const text = { guideHide: "Сховати", guideHideLabel: "Сховати підказку: {n}", guideMore: "Повний посібник" };
    const wrapper = guide({ href: "/help" }, { global: { provide: { [uiShellConfigKey as symbol]: { text } } } });
    expect(hideButton(wrapper).text()).toBe("Сховати");
    expect(hideButton(wrapper).attributes("aria-label")).toBe("Сховати підказку: Working with orders");
    expect(wrapper.get("a").text()).toBe("Повний посібник");
  });

  it("has 44 px buttons and the shared focus ring", () => {
    expect(css).toContain("min-height: 44px");
    expect(css).toContain("min-width: 44px");
    expect(css).toContain("outline: var(--focus-ring");
  });
});
