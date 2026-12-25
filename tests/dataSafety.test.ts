// Edge cases where a wrong result is easy to miss: a failed first read, negative and blank values, an export that
// must not depend on this machine, a cleared field. Synthetic data only.
import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";

import { renderChart, type ChartSpec } from "../src/chart/core";
import { exportPanelValue, fromMilli, themePanelDefaultValue, UiDateTimeField, usePins } from "../src";
import type { ExportedTheme } from "../src/theme/themePanelState";
import { cleanup } from "./helpers";

afterEach(cleanup);

describe("pins after a failed first read", () => {
  it("writes nothing, so the stored pins are not overwritten", async () => {
    const write = vi.fn();
    const pins = usePins({ read: () => Promise.reject(new Error("offline")), write });
    await flushPromises();
    expect(pins.toggle("orders")).toBe(false);
    await flushPromises();
    expect(write).not.toHaveBeenCalled();
    expect(pins.error.value).not.toBeNull();
  });

  it("reads again on the next toggle, and pins once a read succeeds", async () => {
    const read = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue([{ location: "users" }]);
    const write = vi.fn();
    const pins = usePins({ read, write });
    await flushPromises();
    expect(pins.toggle("orders")).toBe(false);
    await flushPromises();
    expect(pins.error.value).toBeNull();
    expect(pins.toggle("orders")).toBe(true);
    await flushPromises();
    expect(write).toHaveBeenCalledWith([{ location: "users" }, { location: "orders" }], undefined);
  });
});

describe("fromMilli", () => {
  it("keeps the sign of a value above -1", () => {
    expect(fromMilli(-500)).toBe("-0.5");
    expect(fromMilli(-1, ",")).toBe("-0,001");
    expect(fromMilli(-1500)).toBe("-1.5");
    expect(fromMilli(-2000)).toBe("-2");
    expect(fromMilli(-0)).toBe("0");
  });
});

describe("chart values", () => {
  const spec: ChartSpec = { kind: "line", title: "T", x: { field: "x", label: "X", type: "number" }, y: { field: "v", label: "V" } };

  it("draws no point for a blank cell", () => {
    const chart = renderChart(spec, [
      { x: 1, v: 4 },
      { x: 2, v: "" },
      { x: 3, v: "  " },
      { x: "", v: 5 },
    ]);
    expect(chart.points.map((point) => point.row)).toEqual([0]);
  });

  for (const [type, xs] of [
    ["number", [10, 11, 14]],
    ["time", ["2026-01-01", "2026-01-02", "2026-01-05"]],
  ] as const) {
    it(`keeps every bar inside the plot on a ${type} axis`, () => {
      const chart = renderChart(
        { ...spec, kind: "bar", x: { field: "x", label: "X", type } },
        xs.map((x) => ({ x, v: 3 })),
      );
      const bars = [...chart.svg.matchAll(/<rect data-series="V" x="([\d.-]+)" y="[\d.-]+" width="([\d.]+)"/g)].map((match) => ({
        left: Number(match[1]),
        width: Number(match[2]),
      }));
      expect(bars).toHaveLength(3);
      let edge = chart.plot.left;
      for (const bar of bars) {
        expect(bar.width).toBeGreaterThan(1);
        expect(bar.left).toBeGreaterThanOrEqual(edge - 0.01);
        edge = bar.left + bar.width;
      }
      expect(edge).toBeLessThanOrEqual(chart.plot.left + chart.plot.width + 0.01);
    });
  }
});

describe("exported theme", () => {
  it("holds the colours of both schemes whatever the mode", () => {
    const defaults = { preset: "light", accent: "" };
    const value = { ...themePanelDefaultValue(defaults), mode: "light" as const };
    const out = JSON.parse(exportPanelValue(value, defaults)) as ExportedTheme;
    expect(out.variables.dark).not.toEqual(out.variables.light);
    expect(out.value.mode).toBe("light");
  });
});

describe("UiDateTimeField cleared from outside", () => {
  it("does not bring the old date back with the next edit", async () => {
    const wrapper = mount(UiDateTimeField, { attachTo: document.body, props: { label: "When", modelValue: "2026-09-28T09:30" } });
    await wrapper.setProps({ modelValue: "" });
    await flushPromises();
    await wrapper.find('input[type="date"]').setValue("2026-10-01");
    await flushPromises();
    expect(wrapper.emitted("update:modelValue")?.at(-1) ?? [""]).toEqual([""]);
    wrapper.unmount();
  });
});
