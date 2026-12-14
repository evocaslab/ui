// `@evocaslab/ui/map`: UiMap and UiPointPicker on the real Leaflet in jsdom, with inline `data:` tiles (nothing is
// fetched).
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import L from "leaflet";
import type { Map as LeafletMap } from "leaflet";
import { afterEach, describe, expect, it, vi } from "vitest";

import { UiMap, UiPointPicker, type MapPoint } from "../src/map";
import { axeOptions, cleanup, mountAttached } from "./helpers";

const LIGHT = "data:image/svg+xml,light-{z}-{x}-{y}";
const DARK = "data:image/svg+xml,dark-{z}-{x}-{y}";
const BASE = { tileUrl: LIGHT, credit: "Test tiles", label: "Delivery point", center: { lat: 50, lng: 30 }, zoom: 5 };

afterEach(() => {
  cleanup();
  delete document.documentElement.dataset.theme;
  vi.unstubAllGlobals();
});

function view(wrapper: { element: Element }): HTMLElement {
  const found = wrapper.element.querySelector<HTMLElement>(".ui-map__view");
  if (found === null) throw new Error("no map element");
  return found;
}

const tiles = (wrapper: { element: Element }): string[] => [...wrapper.element.querySelectorAll("img.leaflet-tile")].map((tile) => tile.getAttribute("src") ?? "");

function mountPicker(props: Record<string, unknown> = {}) {
  const picked: (MapPoint | null)[] = [];
  const wrapper = mountAttached(UiPointPicker, {
    props: {
      ...BASE,
      modelValue: null,
      "onUpdate:modelValue": (value: MapPoint | null) => {
        picked.push(value);
        void set(value);
      },
      ...props,
    },
  });
  // `mountAttached` takes any component, so its `setProps` knows none of this one's props.
  function set(value: MapPoint | null): Promise<void> {
    const values: Record<string, unknown> = { modelValue: value };
    return wrapper.setProps(values);
  }
  return { wrapper, picked, set };
}

const chosen = (wrapper: { element: Element }): string => wrapper.element.querySelector("[role=status]")?.textContent?.trim() ?? "";

async function press(element: Element, key: string): Promise<void> {
  element.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  await flushPromises();
}

describe("UiMap", () => {
  it("is a named, focusable map with the app's tiles, its credit and translated zoom buttons", async () => {
    const wrapper = mountAttached(UiMap, { props: BASE });
    await flushPromises();
    const map = view(wrapper);
    expect(map.getAttribute("role")).toBe("application");
    expect(map.getAttribute("aria-label")).toBe("Delivery point");
    expect(map.getAttribute("tabindex")).toBe("0");
    expect(wrapper.element.querySelector(".ui-map__credit")?.textContent).toBe("Test tiles");
    expect(wrapper.element.querySelector(".leaflet-control-zoom-in")?.getAttribute("title")).toBe("Zoom in");
    expect(tiles(wrapper).every((src) => src.startsWith("data:image/svg+xml,light-"))).toBe(true);
    expect(tiles(wrapper).length).toBeGreaterThan(0);
    const hint = document.getElementById(map.getAttribute("aria-describedby") ?? "");
    expect(hint?.textContent).toContain("arrows move the map");
  });

  it("takes the dark tiles when the page turns dark, and dims the light ones without them", async () => {
    const own = mountAttached(UiMap, { props: { ...BASE, darkTileUrl: DARK } });
    const dimmed = mountAttached(UiMap, { props: BASE });
    await flushPromises();
    expect(dimmed.element.classList.contains("ui-map--dim")).toBe(false);
    document.documentElement.dataset.theme = "dark";
    await flushPromises();
    expect(tiles(own).some((src) => src.startsWith("data:image/svg+xml,dark-"))).toBe(true);
    expect(own.element.classList.contains("ui-map--dim")).toBe(false);
    expect(dimmed.element.classList.contains("ui-map--dim")).toBe(true);
    // The classes Leaflet put on its element survive the re-render.
    expect(view(dimmed).classList.contains("leaflet-container")).toBe(true);
  });

  it("measures itself again when its size changes, and removes the map with the component", async () => {
    const callbacks: (() => void)[] = [];
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: () => void) {
          callbacks.push(callback);
        }
        observe(): void {}
        disconnect(): void {}
      },
    );
    const wrapper = mountAttached(UiMap, { props: BASE });
    await flushPromises();
    const map = wrapper.emitted<[LeafletMap]>("ready")?.[0]?.[0];
    if (map === undefined) throw new Error("no map");
    const measure = vi.spyOn(map, "invalidateSize");
    for (const callback of callbacks) callback();
    expect(measure).toHaveBeenCalled();
    const remove = vi.spyOn(map, "remove");
    wrapper.unmount();
    expect(remove).toHaveBeenCalled();
  });

  it("moves with the arrows and zooms with plus and minus, three times as far with Shift", async () => {
    const wrapper = mountAttached(UiMap, { props: BASE });
    await flushPromises();
    const map = wrapper.emitted<[LeafletMap]>("ready")?.[0]?.[0];
    if (map === undefined) throw new Error("no map");
    const pan = vi.spyOn(map, "panBy");
    const zoom = vi.spyOn(map, "setZoom");
    view(wrapper).focus();
    const key = (keyCode: number, shiftKey = false): void => {
      document.dispatchEvent(new KeyboardEvent("keydown", { keyCode, shiftKey, bubbles: true, cancelable: true }));
    };
    key(39); // Right
    key(38, true); // Shift+Up
    expect(pan).toHaveBeenNthCalledWith(1, [80, 0]);
    expect(pan).toHaveBeenNthCalledWith(2, L.point(0, -240));
    key(187); // Plus
    expect(zoom.mock.calls.at(-1)?.[0]).toBe(6);
    key(189); // Minus
    expect(zoom).toHaveBeenCalledTimes(2);
  });

  it("has no axe findings", async () => {
    const wrapper = mountAttached(UiMap, { props: BASE });
    await flushPromises();
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });
});

describe("UiPointPicker", () => {
  it("sets a point by click", async () => {
    const { wrapper, picked } = mountPicker();
    await flushPromises();
    expect(chosen(wrapper)).toBe("No point set yet.");
    view(wrapper).dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: 40, clientY: 10 }));
    await flushPromises();
    expect(picked).toHaveLength(1);
    expect(picked[0]?.lng).toBeGreaterThan(30);
    expect(picked[0]?.lat).toBeLessThan(50);
    expect(chosen(wrapper)).toMatch(/^Point set: \d+\.\d{5}, \d+\.\d{5}$/);
    expect(wrapper.element.querySelectorAll(".ui-map__pin")).toHaveLength(1);
  });

  it("sets the point at the middle with Enter or Space, and follows the map after the arrows", async () => {
    const { wrapper, picked } = mountPicker();
    await flushPromises();
    const map = view(wrapper);
    map.focus();
    await press(map, "Enter");
    expect(picked.at(-1)).toEqual({ lat: 50, lng: 30 });
    expect(chosen(wrapper)).toBe("Point set: 50.00000, 30.00000");
    const leaflet = wrapper.findComponent(UiMap).emitted<[LeafletMap]>("ready")?.[0]?.[0];
    leaflet?.setView([48, 24], 5, { animate: false });
    await press(map, " ");
    expect(picked.at(-1)).toEqual({ lat: 48, lng: 24 });
  });

  it("leaves Enter on a zoom button to the button", async () => {
    const { wrapper, picked } = mountPicker();
    await flushPromises();
    const zoomIn = wrapper.element.querySelector(".leaflet-control-zoom-in");
    if (zoomIn === null) throw new Error("no zoom button");
    await press(zoomIn, "Enter");
    expect(picked).toEqual([]);
  });

  it("shows a point it was given, moves the pin with it and removes the pin with null", async () => {
    const { wrapper, set } = mountPicker({ center: undefined, modelValue: { lat: 10, lng: 20 } });
    await flushPromises();
    expect(chosen(wrapper)).toBe("Point set: 10.00000, 20.00000");
    expect(wrapper.element.querySelectorAll(".ui-map__pin")).toHaveLength(1);
    await set({ lat: 11, lng: 21 });
    expect(chosen(wrapper)).toBe("Point set: 11.00000, 21.00000");
    await set(null);
    expect(wrapper.element.querySelector(".ui-map__pin")).toBeNull();
  });

  it("says the keys, keeps the pin out of the tab order and has no axe findings", async () => {
    const { wrapper } = mountPicker({ modelValue: { lat: 50, lng: 30 } });
    await flushPromises();
    const ids = (view(wrapper).getAttribute("aria-describedby") ?? "").split(" ");
    expect(ids.map((id) => document.getElementById(id)?.textContent ?? "").join(" ")).toMatch(/Enter sets the point.*Point set/s);
    expect(wrapper.element.querySelector(".ui-map__pin")?.hasAttribute("tabindex")).toBe(false);
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });
});
