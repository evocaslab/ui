// The framework-free chart (src/static/chart.js): `<ui-chart>` enhances a server-drawn figure (B-261206-ui-chart-static-element).
// The core inside it is a generated ES2019 copy of src/chart/core.ts: `just release-chart-build` writes it.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { renderChart, type ChartRow, type ChartSpec } from "../src/chart/core";
// @ts-expect-error reason: a plain Node script (.mjs) without types; it is the one writer of the copy.
import { render } from "../scripts/release/build_chart_static.mjs";
import { axeOptions } from "./helpers";
import axe from "axe-core";

const read = (path: string): string => readFileSync(resolve(process.cwd(), path), "utf8");
const source = read("src/static/chart.js");
/** The written size number: growth needs a new number here, in `entryBudgets.json` and in docs/static-layer.md. */
const MAX_BYTES = 32 * 1024;

const spec: ChartSpec = {
  kind: "line",
  title: "Queue length",
  x: { field: "at", label: "Date", type: "time" },
  y: { field: "jobs", label: "Jobs" },
  series: "queue",
};
const rows: ChartRow[] = [
  { at: "2026-11-02", queue: "main", jobs: 4 },
  { at: "2026-11-03", queue: "main", jobs: 9 },
  { at: "2026-11-04", queue: "main", jobs: 15 },
  { at: "2026-11-02", queue: "side", jobs: 2 },
  { at: "2026-11-03", queue: "side", jobs: 3 },
  { at: "2026-11-04", queue: "side", jobs: 1 },
];

/** The page markup a server writes: the SVG, the table and the data. */
function figure(): string {
  const drawn = renderChart(spec, rows, { width: 600, height: 320, idPrefix: "t" });
  return `<ui-chart><figure><figcaption>Queue length</figcaption><div data-ui-chart-plot>${drawn.svg}</div>
<details class="ui-chart-data"><summary>Data table</summary>${drawn.table}</details>
<script type="application/json">${JSON.stringify({ spec, rows })}</script></figure></ui-chart>`;
}

let loaded = false;
function mount(): HTMLElement {
  // jsdom has no layout: every element is 600 px wide, set before the element upgrades.
  Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, get: () => 600 });
  if (!loaded) {
    (0, eval)(source);
    loaded = true;
  }
  document.body.innerHTML = figure();
  const host = document.querySelector<HTMLElement>("ui-chart");
  if (host === null) throw new Error("no ui-chart");
  return host;
}
afterEach(() => {
  document.body.innerHTML = "";
});

describe("static chart: build", () => {
  it("carries a current copy of the core (run `just release-chart-build`)", () => {
    expect(source).toBe((render as () => string)());
  });

  it("stays plain ES2019: no import, export, optional chaining or ES2020+ calls", () => {
    expect(source).not.toMatch(/^\s*(import|export)\b|\?\.|\?\?|\.replaceAll\(|\.at\(|structuredClone/m);
  });

  it(`stays under ${String(MAX_BYTES)} bytes`, () => {
    expect(Buffer.byteLength(source)).toBeLessThan(MAX_BYTES);
  });
});

describe("static chart: element", () => {
  it("draws the plot, a legend per series and the readout, keeping the server table", () => {
    const host = mount();
    expect(host.hasAttribute("data-ready")).toBe(true);
    expect(host.querySelectorAll(".ui-chart__btn[aria-pressed]")).toHaveLength(2);
    expect(host.querySelector(".ui-chart-area")?.getAttribute("role")).toBe("application");
    expect(host.querySelector("table")).not.toBeNull();
  });

  it("moves along a series with the arrow keys and reads the point out", () => {
    const host = mount();
    const area = host.querySelector<HTMLElement>(".ui-chart-area");
    const readout = host.querySelector(".ui-chart-readout");
    area?.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
    const first = readout?.textContent ?? "";
    expect(first).not.toBe("");
    area?.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
    expect(readout?.textContent).not.toBe(first);
    area?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    expect(readout?.textContent).toBe("");
  });

  it("hides a series from the drawing when its legend button is pressed", () => {
    const host = mount();
    const before = host.querySelectorAll("svg .ui-chart-area svg path, svg path").length;
    host.querySelector<HTMLButtonElement>(".ui-chart__btn[aria-pressed]")?.click();
    expect(host.querySelector(".ui-chart__btn[aria-pressed]")?.getAttribute("aria-pressed")).toBe("false");
    expect(host.querySelectorAll("svg path").length).toBeLessThan(before);
  });

  it("zooms a time axis with + and back out with the button", () => {
    const host = mount();
    const area = host.querySelector<HTMLElement>(".ui-chart-area");
    const out = [...host.querySelectorAll<HTMLButtonElement>(".ui-chart__btn")].find((b) => b.textContent === "Zoom out");
    expect(out?.disabled).toBe(true);
    area?.dispatchEvent(new KeyboardEvent("keydown", { key: "+", bubbles: true, cancelable: true }));
    expect(out?.disabled).toBe(false);
    out?.click();
    expect(out?.disabled).toBe(true);
  });

  it("leaves the server drawing alone when the data is not valid JSON", () => {
    document.body.innerHTML = figure().replace('{"spec"', "{bad");
    const host = document.querySelector("ui-chart");
    if (host === null) throw new Error("no ui-chart");
    host.replaceWith(host.cloneNode(true));
    expect(document.querySelector(".ui-chart-area")).toBeNull();
    expect(document.querySelector("svg")).not.toBeNull();
  });

  it("passes axe once enhanced", async () => {
    const host = mount();
    const result = await axe.run(host, axeOptions);
    expect(result.violations.map((v) => v.id)).toEqual([]);
  });
});
