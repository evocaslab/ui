// UiDashboard: the row packing (no holes for any order and size mix), saved layouts and unknown widgets. jsdom lays
// nothing out, so the box width is stubbed.
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import * as fc from "fast-check";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h } from "vue";

import { UiDashboard } from "../src";
import { gridFor, packRows, resolveLayout, type DashboardDefinition, type DashboardLayout, type PlacedWidget, type WidgetSize } from "../src/dashboard/layout";
import { axeOptions, cleanup, mountAttached } from "./helpers";

const SIZES: readonly WidgetSize[] = ["s", "m", "l", "full"];
const definition: DashboardDefinition = {
  id: "shop",
  widgets: [
    { id: "open", title: "Open orders", kind: "figure", sizes: ["s", "m"], size: "s" },
    { id: "sales", title: "Sales", kind: "figure", sizes: ["s", "m"], size: "s" },
    { id: "chart", title: "Orders by day", kind: "block", sizes: ["l", "full"], size: "l" },
    { id: "extra", title: "New customers", kind: "figure", sizes: ["s"], size: "s", hidden: true },
  ],
};

const originalWidth = Object.getOwnPropertyDescriptor(Element.prototype, "clientWidth");
afterEach(() => {
  cleanup();
  if (originalWidth) Object.defineProperty(Element.prototype, "clientWidth", originalWidth);
});

function host(layout?: DashboardLayout) {
  return defineComponent(
    () => () =>
      h(
        UiDashboard,
        { definition, label: "Shop", layout },
        Object.fromEntries(definition.widgets.map((w) => [w.id, ({ size }: { size: WidgetSize }) => h("p", `${w.title} ${size}`)])),
      ),
  );
}

describe("packRows", () => {
  const placed = fc.array(fc.record({ size: fc.constantFrom(...SIZES), kind: fc.constantFrom("figure" as const, "block" as const) }), { maxLength: 20 });

  it("fills every row for any order, size mix and width, and never narrows a widget", () => {
    fc.assert(
      fc.property(placed, fc.integer({ min: 0, max: 2400 }), (list, width) => {
        const items: PlacedWidget[] = list.map((w, i) => ({ size: w.size, widget: { id: String(i), title: "", kind: w.kind, sizes: SIZES, size: w.size } }));
        const grid = gridFor(width);
        const spans = packRows(items, width);
        let row = 0;
        let kind = "";
        spans.forEach((span, i) => {
          expect(span).toBeGreaterThanOrEqual(grid.spans[list[i]?.size ?? "s"]);
          if (row > 0) expect(list[i]?.kind).toBe(kind);
          kind = list[i]?.kind ?? "";
          row += span;
          expect(row).toBeLessThanOrEqual(grid.columns);
          if (row === grid.columns) row = 0;
        });
        expect(row).toBe(0);
      }),
    );
  });
});

describe("resolveLayout", () => {
  it("uses the app's order without a saved layout", () => {
    expect(resolveLayout(definition).placed.map((p) => p.widget.id)).toEqual(["open", "sales", "chart"]);
  });

  it("keeps the saved order, falls back on a size the widget does not allow, and reports an unknown id", () => {
    const layout: DashboardLayout = {
      v: 1,
      items: [
        { id: "chart", size: "s" },
        { id: "gone", size: "m" },
        { id: "open", size: "m", hidden: true },
        { id: "extra", size: "s" },
        { id: "extra", size: "s" },
      ],
    };
    const result = resolveLayout(definition, layout);
    expect(result.placed.map((p) => `${p.widget.id}:${p.size}`)).toEqual(["chart:l", "extra:s"]);
    expect(result.unknown).toEqual(["gone"]);
  });
});

describe("UiDashboard", () => {
  it("draws the widgets in a labelled list, sized to its own width", async () => {
    Object.defineProperty(Element.prototype, "clientWidth", { configurable: true, get: () => 1200 });
    const wrapper = mountAttached(host());
    await flushPromises();
    const items = wrapper.findAll("li");
    expect(wrapper.find("ul").attributes("aria-label")).toBe("Shop");
    expect(items.map((li) => li.text())).toEqual(["Open orders s", "Sales s", "Orders by day l"]);
    expect(items.map((li) => li.element.style.gridColumn)).toEqual(["span 6", "span 6", "span 12"]);
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });

  it("leaves out an unknown saved widget with a note", async () => {
    const wrapper = mountAttached(host({ v: 1, items: [{ id: "gone", size: "s" }, { id: "open", size: "s" }] }));
    await flushPromises();
    expect(wrapper.findAll("li")).toHaveLength(1);
    expect(wrapper.find('[role="status"]').text()).toBe("Some saved widgets are not available.");
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });
});
