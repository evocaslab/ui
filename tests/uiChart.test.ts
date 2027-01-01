// UiChart: keyboard focus over points with a live readout, tooltip, legend toggles, time zoom, axe. Built-in practice tests.
import axe from "axe-core";
import { nextTick } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { UiChart, type ChartRow, type ChartSpec } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

const spec: ChartSpec = {
  kind: "line",
  title: "Queue length",
  summary: "Two queues over four days.",
  x: { field: "at", label: "Date", type: "time" },
  y: { field: "jobs", label: "Jobs" },
  series: "queue",
};
const rows: ChartRow[] = [];
for (const [q, base] of [["main", 10], ["retry", 2]] as const) {
  for (let d = 1; d <= 8; d += 1) rows.push({ at: `2026-11-0${String(d)}`, queue: q, jobs: base + d });
}

// jsdom has no layout: the frame measures its plot box, so give it a size.
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(600);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

async function mountChart(props: Record<string, unknown> = {}) {
  const wrapper = mountAttached(UiChart, { props: { spec, rows, ...props } });
  await nextTick();
  await nextTick();
  return wrapper;
}

describe("UiChart", () => {
  it("draws the svg and the data table of the core", async () => {
    const w = await mountChart();
    expect(w.find("svg.ui-chart-svg").exists()).toBe(true);
    expect(w.find(".ui-chart-data table").exists()).toBe(true);
    expect(w.findAll(".ui-chart-data tbody tr")).toHaveLength(16);
  });

  it("arrow keys move the focus over points and the live readout says where", async () => {
    const w = await mountChart();
    const area = w.get('[data-testid="chart-area"]');
    expect(w.get('[data-testid="chart-readout"]').attributes("aria-live")).toBe("polite");
    await area.trigger("keydown", { key: "ArrowRight" });
    expect(w.get('[data-testid="chart-readout"]').text()).toContain("main");
    const first = w.get('[data-testid="chart-readout"]').text();
    await area.trigger("keydown", { key: "ArrowRight" });
    expect(w.get('[data-testid="chart-readout"]').text()).not.toBe(first);
    await area.trigger("keydown", { key: "ArrowDown" });
    expect(w.get('[data-testid="chart-readout"]').text()).toContain("retry");
    await area.trigger("keydown", { key: "End" });
    expect(w.get('[data-testid="chart-readout"]').text()).toContain("2026-11-08");
    await area.trigger("keydown", { key: "Escape" });
    expect(w.get('[data-testid="chart-readout"]').text()).toBe("");
  });

  it("shows a tooltip for the focused point", async () => {
    const w = await mountChart();
    expect(w.find('[data-testid="chart-tip"]').exists()).toBe(false);
    await w.get('[data-testid="chart-area"]').trigger("keydown", { key: "Home" });
    expect(w.get('[data-testid="chart-tip"]').text()).toBe(w.get('[data-testid="chart-readout"]').text());
    expect(w.find('[data-testid="chart-focus"]').exists()).toBe(true);
  });

  it("a legend button hides a series from the drawing and the keyboard, and shows it again", async () => {
    const w = await mountChart();
    const buttons = w.findAll('[data-testid="chart-legend"]');
    expect(buttons.map((b) => b.attributes("aria-pressed"))).toEqual(["true", "true"]);
    expect(w.findAll("g.ui-chart-marks [data-series='retry']").length).toBeGreaterThan(0);
    await buttons[1]?.trigger("click");
    expect(buttons[1]?.attributes("aria-pressed")).toBe("false");
    expect(w.findAll("g.ui-chart-marks [data-series='retry']")).toHaveLength(0);
    await w.get('[data-testid="chart-area"]').trigger("keydown", { key: "ArrowDown" });
    await w.get('[data-testid="chart-area"]').trigger("keydown", { key: "ArrowDown" });
    expect(w.get('[data-testid="chart-readout"]').text()).toContain("main");
    expect(w.findAll(".ui-chart-data tbody tr")).toHaveLength(16);
    await buttons[1]?.trigger("click");
    expect(w.findAll("g.ui-chart-marks [data-series='retry']").length).toBeGreaterThan(0);
  });

  it("a time axis zooms with + and -, Reset zoom and the 0 key return to the whole range", async () => {
    const w = await mountChart();
    const area = w.get('[data-testid="chart-area"]');
    const all = w.findAll("g.ui-chart-marks [data-series]").length;
    expect(w.find('[data-testid="chart-reset"]').exists()).toBe(false);
    await area.trigger("keydown", { key: "+" });
    expect(w.findAll("g.ui-chart-marks [data-series]").length).toBeLessThan(all);
    expect(w.find('[data-testid="chart-reset"]').exists()).toBe(true);
    await w.get('[data-testid="chart-reset"]').trigger("click");
    expect(w.findAll("g.ui-chart-marks [data-series]")).toHaveLength(all);
    await area.trigger("keydown", { key: "+" });
    await w.get(".ui-chart").trigger("keydown", { key: "0" });
    expect(w.find('[data-testid="chart-reset"]').exists()).toBe(false);
    await w.get('[data-testid="chart-zoom-in"]').trigger("click");
    expect(w.find('[data-testid="chart-reset"]').exists()).toBe(true);
  });

  it("panning on at the left edge keeps the zoom range of a bar chart", async () => {
    const w = await mountChart({ spec: { ...spec, kind: "bar" } });
    const area = w.get('[data-testid="chart-area"]');
    await area.trigger("keydown", { key: "+" });
    for (let i = 0; i < 6; i += 1) await area.trigger("keydown", { key: "ArrowLeft", shiftKey: true });
    const atEdge = w.get("svg.ui-chart-svg").html();
    await area.trigger("keydown", { key: "ArrowLeft", shiftKey: true });
    await area.trigger("keydown", { key: "ArrowLeft", shiftKey: true });
    expect(w.get("svg.ui-chart-svg").html()).toBe(atEdge);
  });

  it("a category chart has no zoom buttons", async () => {
    const w = await mountChart({
      spec: { kind: "bar", title: "B", x: { field: "k", label: "K" }, y: { field: "v", label: "V" } },
      rows: [{ k: "a", v: 1 }, { k: "b", v: 2 }],
    });
    expect(w.find('[data-testid="chart-zoom-in"]').exists()).toBe(false);
    expect(w.findAll('[data-testid="chart-legend"]')).toHaveLength(0);
  });

  it("emits the core's warnings", async () => {
    const big: ChartRow[] = Array.from({ length: 2500 }, (_, i) => ({ at: i * 1000, queue: "a", jobs: i % 9 }));
    const w = await mountChart({ rows: big });
    expect(w.emitted("warnings")?.at(-1)?.[0]).toHaveLength(1);
  });

  it("says there is no data instead of drawing an empty plot and table", async () => {
    const w = await mountChart({ rows: [] });
    expect(w.text()).toContain("No data to show.");
    expect(w.find('[data-testid="chart-area"]').exists()).toBe(false);
    expect(w.find(".ui-chart-data").exists()).toBe(false);
    expect((await axe.run(w.element as Element, axeOptions)).violations).toEqual([]);
  });

  it("has no axe violations", async () => {
    const w = await mountChart();
    await w.get('[data-testid="chart-area"]').trigger("keydown", { key: "Home" });
    const results = await axe.run(w.element as HTMLElement, axeOptions);
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });
});

describe("UiChart pointer and focus faults", () => {
  it("a cancelled drag does not zoom", async () => {
    const w = await mountChart();
    const area = w.get('[data-testid="chart-area"]');
    (area.element as HTMLElement).setPointerCapture = () => undefined;
    const pointer = (type: string, clientX: number): Event => Object.assign(new Event(type, { bubbles: true }), { clientX, clientY: 50, button: 0, pointerId: 1, pointerType: "mouse" });
    area.element.dispatchEvent(pointer("pointerdown", 100));
    area.element.dispatchEvent(pointer("pointermove", 300));
    area.element.dispatchEvent(pointer("pointercancel", 300));
    await nextTick();
    expect(w.find('[data-testid="chart-reset"]').exists()).toBe(false);
  });

  it("the focused row stays focused when a zoom drops points before it", async () => {
    const w = await mountChart();
    const area = w.get('[data-testid="chart-area"]');
    for (let i = 0; i < 6; i += 1) await area.trigger("keydown", { key: "ArrowRight" });
    const readout = w.get('[data-testid="chart-readout"]').text();
    expect(readout).toContain("2026-11-06");
    await area.trigger("keydown", { key: "+" });
    expect(w.get('[data-testid="chart-readout"]').text()).toBe(readout);
  });
});
