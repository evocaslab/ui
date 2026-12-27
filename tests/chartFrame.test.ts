// UiChartFrame and its fit arithmetic (lifted from a consumer app's charts): built-in practice tests.
import { mount } from "@vue/test-utils";
import axe from "axe-core";
import { h, nextTick } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  CHART_DEFAULT_HEIGHT,
  CHART_FIT_MARGIN,
  CHART_FIT_MAX_ASPECT,
  CHART_FIT_MIN_HEIGHT,
  chartFitHeight,
  chartPlotHeight,
  UiChartFrame,
  uiShellConfigKey,
} from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

describe("chartFitHeight", () => {
  it("uses the available height inside the bounds", () => {
    expect(chartFitHeight(1000, 500)).toBe(500);
  });

  it("never goes under the minimum, even on a short window", () => {
    expect(chartFitHeight(1000, 50)).toBe(CHART_FIT_MIN_HEIGHT);
    expect(chartFitHeight(1000, -300)).toBe(CHART_FIT_MIN_HEIGHT);
  });

  it("caps the height at the aspect share of the width", () => {
    expect(chartFitHeight(800, 2000)).toBe(800 * CHART_FIT_MAX_ASPECT);
  });

  it("keeps the minimum when the aspect cap would be smaller (a narrow plot)", () => {
    expect(chartFitHeight(100, 2000)).toBe(CHART_FIT_MIN_HEIGHT);
  });

  it("treats a non-finite or negative width as zero and a non-finite height as the default", () => {
    expect(chartFitHeight(Number.NaN, 500)).toBe(CHART_FIT_MIN_HEIGHT);
    expect(chartFitHeight(-10, 500)).toBe(CHART_FIT_MIN_HEIGHT);
    expect(chartFitHeight(1000, Number.NaN)).toBe(CHART_DEFAULT_HEIGHT);
    expect(chartFitHeight(1000, Number.POSITIVE_INFINITY)).toBe(CHART_DEFAULT_HEIGHT);
  });

  it("returns whole pixels", () => {
    expect(Number.isInteger(chartFitHeight(333, 1000.4))).toBe(true);
  });
});

describe("chartPlotHeight", () => {
  it("is the fixed height while fit is off", () => {
    expect(chartPlotHeight({ fit: false, width: 1000, windowHeight: 900, chrome: 80 })).toBe(CHART_DEFAULT_HEIGHT);
    expect(chartPlotHeight({ fit: false, width: 1000, windowHeight: 900, chrome: 80, height: 240 })).toBe(240);
    expect(chartPlotHeight({ fit: false, width: 1000, windowHeight: 900, chrome: 80, height: Number.NaN })).toBe(CHART_DEFAULT_HEIGHT);
  });

  it("subtracts the chrome and the margin from the window while fit is on", () => {
    expect(chartPlotHeight({ fit: true, width: 1200, windowHeight: 800, chrome: 76 })).toBe(800 - 76 - CHART_FIT_MARGIN);
  });

  it("ignores a non-finite chrome", () => {
    expect(chartPlotHeight({ fit: true, width: 1200, windowHeight: 800, chrome: Number.NaN })).toBe(800 - CHART_FIT_MARGIN);
  });
});

type Observed = { callback: ResizeObserverCallback; disconnect: ReturnType<typeof vi.fn> };
const observers: Observed[] = [];
const originalObserver = globalThis.ResizeObserver;

beforeEach(() => {
  observers.length = 0;
  globalThis.ResizeObserver = class {
    readonly disconnect = vi.fn();
    constructor(callback: ResizeObserverCallback) {
      observers.push({ callback, disconnect: this.disconnect });
    }
    observe(): void {}
    unobserve(): void {}
  } as unknown as typeof ResizeObserver;
});

const frames: { unmount: () => void }[] = [];

afterEach(() => {
  for (const wrapper of frames.splice(0)) wrapper.unmount();
  cleanup();
  globalThis.ResizeObserver = originalObserver;
});

type FrameProps = { title?: string | undefined; fit?: boolean; zoomed?: boolean; height?: number };

function frame(props: FrameProps = {}, slots: Record<string, unknown> = {}) {
  const host = document.createElement("div");
  document.body.append(host);
  const wrapper = mount(UiChartFrame, {
    attachTo: host,
    props: { title: "Loss", ...props },
    slots: {
      default: ({ width, height }: { width: number; height: number }) => h("p", { "data-testid": "size" }, `${width}x${height}`),
      ...slots,
    },
  });
  frames.push(wrapper);
  return wrapper;
}

describe("UiChartFrame", () => {
  it("has no accessibility violations (axe), fit off and on, zoomed", async () => {
    const w = frame({ zoomed: true });
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
    await w.setProps({ fit: true });
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });

  it("is a group named by its title, or by the default name without one", () => {
    const w = frame();
    const group = w.get("[role=group]");
    expect(document.getElementById(group.attributes("aria-labelledby") ?? "")?.textContent).toBe("Loss");
    cleanup();
    const bare = frame({ title: undefined });
    expect(bare.get("[role=group]").attributes("aria-label")).toBe("Chart");
  });

  it("the fit button is a real button with aria-pressed and emits update:fit", async () => {
    const w = frame();
    const button = w.get("[data-testid=chart-fit]");
    expect(button.element.tagName).toBe("BUTTON");
    expect(button.attributes("type")).toBe("button");
    expect(button.attributes("aria-pressed")).toBe("false");
    await button.trigger("click");
    expect(w.emitted("update:fit")).toEqual([[true]]);
    await w.setProps({ fit: true });
    expect(button.attributes("aria-pressed")).toBe("true");
    await button.trigger("click");
    expect(w.emitted("update:fit")?.[1]).toEqual([false]);
  });

  it("shows Reset zoom only while zoomed, and it emits reset", async () => {
    const w = frame();
    expect(w.find("[data-testid=chart-reset]").exists()).toBe(false);
    await w.setProps({ zoomed: true });
    const reset = w.get("[data-testid=chart-reset]");
    expect(reset.text()).toBe("Reset zoom");
    await reset.trigger("click");
    expect(w.emitted("reset")).toHaveLength(1);
  });

  it("f toggles fit and 0 resets the zoom (only while zoomed) when focus is inside the frame", async () => {
    const w = frame();
    const button = w.get("[data-testid=chart-fit]");
    (button.element as HTMLElement).focus();
    await button.trigger("keydown", { key: "f" });
    expect(w.emitted("update:fit")).toEqual([[true]]);
    await button.trigger("keydown", { key: "0" });
    expect(w.emitted("reset")).toBeUndefined();
    await w.setProps({ zoomed: true });
    await button.trigger("keydown", { key: "0" });
    expect(w.emitted("reset")).toHaveLength(1);
    for (const modifier of ["ctrlKey", "altKey", "metaKey"]) await button.trigger("keydown", { key: "f", [modifier]: true });
    expect(w.emitted("update:fit")).toHaveLength(1);
  });

  it("ignores the keys in an input, a textarea, a select and contenteditable", async () => {
    const w = frame(
      { zoomed: true },
      {
        toolbar: () => [
          h("label", ["Search ", h("input", { "data-testid": "in" })]),
          h("label", ["Note ", h("textarea", { "data-testid": "ta" })]),
          h("label", ["Kind ", h("select", { "data-testid": "sel" }, [h("option", "a")])]),
          h("div", { contenteditable: "true", role: "textbox", "aria-label": "Edit", "data-testid": "ce" }, [h("span", { "data-testid": "ce-child" }, "x")]),
        ],
      },
    );
    for (const id of ["in", "ta", "sel", "ce", "ce-child"]) {
      await w.get(`[data-testid=${id}]`).trigger("keydown", { key: "f" });
      await w.get(`[data-testid=${id}]`).trigger("keydown", { key: "0" });
    }
    expect(w.emitted("update:fit")).toBeUndefined();
    expect(w.emitted("reset")).toBeUndefined();
  });

  it("gives the slot the plot width and height, fixed while fit is off and fitted to the window while on", async () => {
    const w = frame({ height: 240 });
    const plot = w.get("[data-testid=chart-plot]").element as HTMLElement;
    Object.defineProperty(plot, "clientWidth", { configurable: true, value: 1000 });
    Object.defineProperty(plot, "offsetHeight", { configurable: true, value: 240 });
    Object.defineProperty(w.element, "offsetHeight", { configurable: true, value: 300 });
    observers[0]?.callback([], {} as ResizeObserver);
    await nextTick();
    expect(w.get("[data-testid=size]").text()).toBe("1000x240");
    expect(plot.style.height).toBe("240px");
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 700 });
    await w.setProps({ fit: true });
    await nextTick();
    // chrome = 300 - 240 = 60; 700 - 60 - 24 = 616, under the 750 aspect cap
    expect(w.get("[data-testid=size]").text()).toBe("1000x616");
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 500 });
    window.dispatchEvent(new Event("resize"));
    await nextTick();
    expect(w.get("[data-testid=size]").text()).toBe("1000x416");
  });

  it("disconnects the observer and stops listening to the window on unmount", () => {
    const remove = vi.spyOn(window, "removeEventListener");
    const w = frame();
    expect(observers).toHaveLength(1);
    w.unmount();
    expect(observers[0]?.disconnect).toHaveBeenCalledOnce();
    expect(remove).toHaveBeenCalledWith("resize", expect.any(Function));
    remove.mockRestore();
  });

  it("takes its texts from uiShellConfigKey", () => {
    const w = mountAttached(UiChartFrame, {
      props: { zoomed: true },
      global: { provide: { [uiShellConfigKey as symbol]: { text: { chartLabel: "Графік", chartFit: "Вмістити в екран", chartResetZoom: "Скинути масштаб" } } } },
    });
    expect(w.get("[role=group]").attributes("aria-label")).toBe("Графік");
    expect(w.get("[data-testid=chart-fit]").text()).toBe("Вмістити в екран");
    expect(w.get("[data-testid=chart-reset]").text()).toBe("Скинути масштаб");
  });
});
