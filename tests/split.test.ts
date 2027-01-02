// UiSplit and useRoom: panes side by side only when both fit the component's own box, a separator that works by keys and
// pointer, a remembered size, and focus that never stays in a hidden pane. jsdom lays nothing out, so the box width and
// the ResizeObserver are stubbed.
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { defineComponent, h } from "vue";

import { UiSplit } from "../src/layouts";
import { axeOptions, cleanup, mountAttached, setProps } from "./helpers";

let boxWidth = 1000;
const resizes: (() => void)[] = [];
const originalObserver = globalThis.ResizeObserver;
const originalWidth = Object.getOwnPropertyDescriptor(Element.prototype, "clientWidth");

beforeEach(() => {
  boxWidth = 1000;
  resizes.length = 0;
  localStorage.clear();
  Object.defineProperty(Element.prototype, "clientWidth", { configurable: true, get: () => boxWidth });
  globalThis.ResizeObserver = class implements ResizeObserver {
    constructor(callback: ResizeObserverCallback) {
      resizes.push(() => {
        callback([], this);
      });
    }
    observe(): void {
      // The test calls the callback itself.
    }
    unobserve(): void {
      // Nothing observed.
    }
    disconnect(): void {
      // Nothing to release.
    }
  };
});

afterEach(() => {
  cleanup();
  globalThis.ResizeObserver = originalObserver;
  if (originalWidth) Object.defineProperty(Element.prototype, "clientWidth", originalWidth);
});

async function resize(width: number): Promise<void> {
  boxWidth = width;
  for (const call of resizes) call();
  await flushPromises();
}

const Host = defineComponent({
  props: { show: { type: String, default: "main" }, persistKey: { type: String, default: undefined } },
  setup: (props) => () =>
    h(
      UiSplit,
      { show: props.show === "side" ? "side" : "main", persistKey: props.persistKey },
      {
        main: () => [h("h2", "Orders"), h("input", { "aria-label": "Search" })],
        side: () => [h("h2", "Order 1"), h("input", { "aria-label": "Note" })],
      },
    ),
});

async function split(props: Record<string, unknown> = {}) {
  const wrapper = mountAttached(Host, { props });
  await flushPromises();
  return wrapper;
}

const separator = (wrapper: ReturnType<typeof mountAttached>) => wrapper.find("[role='separator']");
const pane = (wrapper: ReturnType<typeof mountAttached>, name: string) => wrapper.find<HTMLElement>(`[data-pane='${name}']`);
const now = (wrapper: ReturnType<typeof mountAttached>): number => Number(separator(wrapper).attributes("aria-valuenow"));

describe("UiSplit", () => {
  it("shows both panes only when both minimums and the separator fit its own box", async () => {
    boxWidth = 783;
    const wrapper = await split();
    expect(separator(wrapper).exists()).toBe(false);
    expect(pane(wrapper, "main").element.style.display).toBe("");
    expect(pane(wrapper, "side").element.style.display).toBe("none");
    await resize(784);
    expect(separator(wrapper).exists()).toBe(true);
    expect(pane(wrapper, "side").element.style.display).toBe("");
  });

  it("shows the side pane alone on request, and keeps the other mounted", async () => {
    boxWidth = 390;
    const wrapper = await split({ show: "side" });
    expect(pane(wrapper, "main").element.style.display).toBe("none");
    expect(pane(wrapper, "main").find("input").exists()).toBe(true);
    expect(pane(wrapper, "side").element.style.display).toBe("");
  });

  it("moves the separator by arrows, Home, End and Delete, within both minimums", async () => {
    boxWidth = 1024; // 1000 px for the panes: main from 36 % to 60 %
    const wrapper = await split();
    const handle = separator(wrapper);
    expect(handle.attributes("tabindex")).toBe("0");
    expect([now(wrapper), Number(handle.attributes("aria-valuemin")), Number(handle.attributes("aria-valuemax"))]).toEqual([50, 36, 60]);
    await handle.trigger("keydown", { key: "ArrowRight" });
    expect(now(wrapper)).toBe(52);
    await handle.trigger("keydown", { key: "ArrowLeft", shiftKey: true });
    expect(now(wrapper)).toBe(45);
    await handle.trigger("keydown", { key: "End" });
    expect(now(wrapper)).toBe(60);
    await handle.trigger("keydown", { key: "ArrowRight" });
    expect(now(wrapper)).toBe(60);
    await handle.trigger("keydown", { key: "Home" });
    expect(now(wrapper)).toBe(36);
    await handle.trigger("keydown", { key: "Delete" });
    expect(now(wrapper)).toBe(50);
  });

  it("follows the pointer and stores the size when it is let go", async () => {
    boxWidth = 1024;
    const wrapper = await split({ persistKey: "orders" });
    const element = separator(wrapper).element as HTMLElement; // reason: a div
    element.setPointerCapture = () => undefined;
    const pointer = (type: string, clientX: number): void => {
      element.dispatchEvent(new MouseEvent(type, { clientX, button: 0, bubbles: true }));
    };
    pointer("pointerdown", 500);
    pointer("pointermove", 570);
    await flushPromises();
    expect(now(wrapper)).toBe(57);
    expect(localStorage.getItem("ui.split.orders.v1")).toBeNull();
    pointer("pointerup", 570);
    expect(JSON.parse(localStorage.getItem("ui.split.orders.v1") ?? "0")).toBeCloseTo(0.57);
  });

  it("restores the stored size, and ignores a stored value that is not a share", async () => {
    boxWidth = 1024;
    localStorage.setItem("ui.split.orders.v1", "0.4");
    expect(now(await split({ persistKey: "orders" }))).toBe(40);
    localStorage.setItem("ui.split.other.v1", "7");
    expect(now(await split({ persistKey: "other" }))).toBe(50);
  });

  it("moves focus to the shown pane's heading when a narrower box hides the focused pane", async () => {
    const wrapper = await split();
    pane(wrapper, "side").find<HTMLInputElement>("input").element.focus();
    await resize(500);
    expect(document.activeElement?.textContent).toBe("Orders");
  });

  it("moves focus off the separator when it goes away, and off a pane that show hides", async () => {
    const wrapper = await split();
    (separator(wrapper).element as HTMLElement).focus(); // reason: a div
    await resize(500);
    expect(document.activeElement?.textContent).toBe("Orders");
    pane(wrapper, "main").find<HTMLInputElement>("input").element.focus();
    await setProps(wrapper, { show: "side" });
    await flushPromises();
    expect(document.activeElement?.textContent).toBe("Order 1");
  });

  it("opens tap resize buttons on separator click and Escape returns focus", async () => {
    boxWidth = 1024;
    const wrapper = await split({ persistKey: "orders" });
    const handle = separator(wrapper);
    expect(wrapper.find("[data-split-controls]").exists()).toBe(false);
    await handle.trigger("click");
    expect(wrapper.find("[data-split-controls]").exists()).toBe(true);
    await wrapper.get("[data-split-widen]").trigger("click");
    expect(now(wrapper)).toBe(56);
    await wrapper.get("[data-split-narrow]").trigger("click");
    expect(now(wrapper)).toBe(50);
    await wrapper.get("[data-split-widen]").trigger("click");
    expect(now(wrapper)).toBe(56);
    await wrapper.get("[data-split-reset]").trigger("click");
    expect(now(wrapper)).toBe(50);
    expect((await axe.run(wrapper.element as Element, axeOptions)).violations).toEqual([]); // reason: the mounted root
    await wrapper.get("[data-split-widen]").trigger("keydown", { key: "Escape" });
    expect(wrapper.find("[data-split-controls]").exists()).toBe(false);
    expect(document.activeElement).toBe(handle.element);
  });

  it("has no accessibility violations", async () => {
    const wrapper = await split();
    const results = await axe.run(wrapper.element as Element, axeOptions); // reason: the mounted root
    expect(results.violations).toEqual([]);
  });
});
