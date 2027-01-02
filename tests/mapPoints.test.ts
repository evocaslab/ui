// Grid grouping (`groupPoints`) and `UiMap` with `points`: bounded marker counts, selection sync, and no Tab stops on markers.
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import type { Map as LeafletMap } from "leaflet";
import { afterEach, describe, expect, it } from "vitest";

import { groupPoints, UiMap, type MapMarker } from "../src/map";
import { axeOptions, cleanup, mountAttached } from "./helpers";

const TILES = "data:image/svg+xml,light-{z}-{x}-{y}";
const BASE = { tileUrl: TILES, credit: "Test tiles", label: "Sites map", center: { lat: 50.45, lng: 30.52 }, zoom: 11 };

function seededPoints(count: number): MapMarker[] {
  return Array.from({ length: count }, (_, at) => {
    const r1 = Math.sin(at * 12.9898 + 78.233) * 43758.5453;
    const r2 = Math.sin((at + 1) * 93.9898 + 11.713) * 28461.1234;
    return {
      id: String(at + 1),
      lat: 50.33 + (r1 - Math.floor(r1)) * 0.24,
      lng: 30.34 + (r2 - Math.floor(r2)) * 0.36,
      name: `Site #${String(at + 1)}`,
    };
  });
}

afterEach(() => {
  cleanup();
});

describe("groupPoints", () => {
  it("groups 5,000 points into at most 400 markers at three zoom levels", () => {
    const points = seededPoints(5000);
    for (const zoom of [8, 11, 14]) {
      const groups = groupPoints(points, { zoom });
      expect(groups.length, `zoom ${String(zoom)}`).toBeGreaterThan(0);
      expect(groups.length, `zoom ${String(zoom)}`).toBeLessThanOrEqual(400);
      const total = groups.reduce((sum, group) => sum + group.points.length, 0);
      expect(total).toBe(5000);
    }
  });

  it("excludes points outside the visible bounds and handles antimeridian wrapping", () => {
    const points: MapMarker[] = [
      { id: "a", lat: 10, lng: 179.5, name: "East edge" },
      { id: "b", lat: 10, lng: -179.5, name: "West edge" },
      { id: "c", lat: 10, lng: 0, name: "Middle" },
    ];
    const wrapped = groupPoints(points, { zoom: 4, bounds: { north: 20, south: 0, west: 175, east: -175 } });
    const ids = wrapped.flatMap((group) => group.points.map((point) => point.id)).sort();
    expect(ids).toEqual(["a", "b"]);
  });

  it("marks the single point or its enclosing group when selectedId matches", () => {
    const points: MapMarker[] = [
      { id: "1", lat: 50.45, lng: 30.52, name: "One" },
      { id: "2", lat: 50.4501, lng: 30.5201, name: "Two" },
      { id: "3", lat: 52.0, lng: 32.0, name: "Far" },
    ];
    const grouped = groupPoints(points, { zoom: 10, selectedId: "2" });
    expect(grouped.find((group) => group.points.length === 2)?.selected).toBe(true);
    expect(grouped.find((group) => group.id === "3")?.selected).toBe(false);
    const single = groupPoints(points, { zoom: 10, selectedId: "3" });
    expect(single.find((group) => group.id === "3")?.selected).toBe(true);
  });
});

describe("UiMap with points", () => {
  it("draws markers without Tab stops, marks the selected point, and emits select on click", async () => {
    const points: MapMarker[] = [
      { id: "a", lat: 50.45, lng: 30.52, name: "Alpha" },
      { id: "b", lat: 51.0, lng: 31.2, name: "Beta" },
    ];
    const wrapper = mountAttached(UiMap, { props: { ...BASE, zoom: 7, points, selected: "a" } });
    await flushPromises();
    const root = wrapper.element as Element; // reason: the mounted root, typed `any` by test-utils
    const markers = [...root.querySelectorAll<HTMLElement>(".ui-map__point")];
    expect(markers.length).toBeGreaterThanOrEqual(1);
    expect(markers.every((el) => !el.hasAttribute("tabindex"))).toBe(true);
    const alpha = root.querySelector<HTMLElement>('[data-point-id="a"]');
    expect(alpha?.classList.contains("ui-map__point--selected")).toBe(true);
    alpha?.click();
    await flushPromises();
    expect(wrapper.emitted("select")).toEqual([["a"]]);
    expect((await axe.run(root, axeOptions)).violations).toEqual([]);
  });

  it("emits selectGroup when clicking a group at maxZoom or stacked at the same spot", async () => {
    const points: MapMarker[] = [
      { id: "s1", lat: 50.45, lng: 30.52, name: "Stack 1" },
      { id: "s2", lat: 50.45, lng: 30.52, name: "Stack 2" },
    ];
    const wrapper = mountAttached(UiMap, { props: { ...BASE, zoom: 15, maxZoom: 19, points } });
    await flushPromises();
    const map = wrapper.emitted<[LeafletMap]>("ready")?.[0]?.[0];
    expect(map).toBeDefined();
    const root = wrapper.element as Element; // reason: the mounted root, typed `any` by test-utils
    const groupEl = root.querySelector<HTMLElement>(".ui-map__group");
    expect(groupEl?.dataset.groupSize).toBe("2");
    groupEl?.click();
    await flushPromises();
    expect(wrapper.emitted("selectGroup")).toEqual([[["s1", "s2"]]]);
  });
});
