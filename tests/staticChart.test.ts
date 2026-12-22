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
const MAX_BYTES = 37 * 1024;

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

  it("sets no markup with innerHTML (the SVG is parsed with DOMParser)", () => {
    expect(source).not.toMatch(/\.innerHTML\s*=/);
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

  it("redraws the SVG as real SVG nodes and draws the focus ring in the overlay", () => {
    const host = mount();
    const svg = host.querySelector("[data-ui-chart-plot] svg");
    expect(svg?.namespaceURI).toBe("http://www.w3.org/2000/svg");
    host.querySelector<HTMLElement>(".ui-chart-area")?.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
    const ring = host.querySelector(".ui-chart-area circle[r='9']");
    expect(ring?.namespaceURI).toBe("http://www.w3.org/2000/svg");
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

// B-261210-ui-static-parts-and-live-charts: time-range switch, a visually hidden table, a bar click that lists its period.
const barSpec: ChartSpec = { kind: "bar", title: "Releases per month", x: { field: "month", label: "Month", type: "category" }, y: { field: "releases", label: "Releases" } };
const barRows: ChartRow[] = [
  { month: "2026-09", releases: 2 },
  { month: "2026-10", releases: 3 },
  { month: "2026-11", releases: 1 },
];
const releases = `<ul id="rel" aria-live="polite"><li data-period="2026-09-02" id="r1">a</li><li data-period="2026-09-21" id="r2">b</li><li data-period="2026-10-08" id="r3">c</li><li data-period="2026-11-14" id="r4">d</li></ul>`;

function figureOf(chartSpec: ChartSpec, chartRows: ChartRow[], attrs: string, extra: string): string {
  const drawn = renderChart(chartSpec, chartRows, { width: 600, height: 320, idPrefix: "t" });
  return `<ui-chart${attrs}><figure><figcaption>${chartSpec.title}</figcaption>${extra}<div data-ui-chart-plot>${drawn.svg}</div>
<details class="ui-chart-data"><summary>Data table</summary>${drawn.table}</details>
<script type="application/json">${JSON.stringify({ spec: chartSpec, rows: chartRows })}</script></figure></ui-chart>${attrs.includes("data-list") ? releases : ""}`;
}

function mountWith(html: string): HTMLElement {
  Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, get: () => 600 });
  if (!loaded) {
    (0, eval)(source);
    loaded = true;
  }
  document.body.innerHTML = html;
  const host = document.querySelector<HTMLElement>("ui-chart");
  if (host === null) throw new Error("no ui-chart");
  return host;
}

const rangeButtons = `<div class="ui-chart-ranges" role="group" aria-label="Time range"><button type="button" class="ui-chart__btn" data-range="3">Last 3 days</button><button type="button" class="ui-chart__btn" data-range="all" aria-pressed="true">All</button></div>`;
const longRows: ChartRow[] = Array.from({ length: 10 }, (_, i) => ({ at: `2026-11-${String(i + 1).padStart(2, "0")}`, queue: "main", jobs: i + 1 }));
const press = (host: HTMLElement, key: string): void => {
  host.querySelector(".ui-chart-area")?.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
};
const hiddenItems = (): string[] => [...document.querySelectorAll<HTMLElement>("#rel li")].filter((li) => li.hidden).map((li) => li.id);

describe("static chart: time-range switch", () => {
  it("narrows a time axis to the last N days, shows the pressed state and goes back with All", () => {
    const host = mountWith(figureOf(spec, longRows, "", rangeButtons));
    const [last, all] = [...host.querySelectorAll<HTMLButtonElement>("button[data-range]")];
    expect(all?.getAttribute("aria-pressed")).toBe("true");
    expect(last?.getAttribute("aria-pressed")).toBe("false");
    const marks = (): number => host.querySelectorAll("svg circle[data-series]").length;
    const before = marks();
    last?.click();
    expect(last?.getAttribute("aria-pressed")).toBe("true");
    expect(all?.getAttribute("aria-pressed")).toBe("false");
    expect(marks()).toBeLessThan(before);
    all?.click();
    expect(all?.getAttribute("aria-pressed")).toBe("true");
    expect(marks()).toBe(before);
  });

  it("the zoom-out button and the range switch agree", () => {
    const host = mountWith(figureOf(spec, longRows, "", rangeButtons));
    const last = host.querySelector<HTMLButtonElement>('button[data-range="3"]');
    last?.click();
    const out = [...host.querySelectorAll<HTMLButtonElement>(".ui-chart__btn")].find((b) => b.textContent === "Zoom out");
    expect(out?.disabled).toBe(false);
    out?.click();
    // A custom span matches no preset: none is pressed, and All still resets it.
    expect(host.querySelector('button[data-range="3"]')?.getAttribute("aria-pressed")).toBe("false");
    expect(host.querySelector('button[data-range="all"]')?.getAttribute("aria-pressed")).toBe("false");
    host.querySelector<HTMLButtonElement>('button[data-range="all"]')?.click();
    expect(out?.disabled).toBe(true);
  });

  it("is hidden until the chart is enhanced, and on a chart without a time axis", () => {
    expect(read("src/static/chart.css")).toContain("ui-chart:not([data-ready]) .ui-chart-ranges { display: none; }");
    const host = mountWith(figureOf(barSpec, barRows, "", rangeButtons));
    expect(host.querySelector<HTMLButtonElement>("button[data-range]")?.hidden).toBe(true);
  });
});

describe("static chart: text table for screen readers", () => {
  it("data-table=sr moves the table out of the fold into a visually hidden block", () => {
    const host = mountWith(figureOf(spec, rows, ' data-table="sr"', ""));
    expect(host.querySelector("details")).toBeNull();
    const block = host.querySelector(".ui-chart-sr");
    expect(block?.querySelectorAll("tbody tr")).toHaveLength(rows.length);
    expect(read("src/static/chart.css")).toMatch(/\.ui-chart-sr \{[^}]*clip-path: inset\(50%\)/);
    expect(read("src/static/chart.css")).not.toMatch(/\.ui-chart-sr \{[^}]*display: none/);
  });

  it("without the attribute the fold stays", () => {
    const host = mountWith(figureOf(spec, rows, "", ""));
    expect(host.querySelector("details.ui-chart-data table")).not.toBeNull();
    expect(host.querySelector(".ui-chart-sr")).toBeNull();
  });
});

describe("static chart: a bar lists its period", () => {
  /** Move to the first bar with the keyboard, then read where the focus ring is drawn: that is where a click lands. */
  function barPoint(host: HTMLElement, index: number): { x: number; y: number } {
    for (let i = 0; i <= index; i++) press(host, "ArrowRight");
    const ring = host.querySelector(".ui-chart-overlay circle");
    return { x: Number(ring?.getAttribute("cx")), y: Number(ring?.getAttribute("cy")) };
  }
  const clickAt = (host: HTMLElement, at: { x: number; y: number }): void => {
    host.querySelector(".ui-chart-area")?.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: at.x, clientY: at.y + 20 }));
  };

  it("a click on a bar shows its value and lists only that month's items; the same bar again lists all", () => {
    const host = mountWith(figureOf(barSpec, barRows, ' data-list="#rel"', ""));
    const at = barPoint(host, 1);
    press(host, "Escape");
    clickAt(host, at);
    expect(host.querySelector(".ui-chart-readout")?.textContent).toContain("2026-10");
    expect(hiddenItems()).toEqual(["r1", "r2", "r4"]);
    clickAt(host, at);
    expect(hiddenItems()).toEqual([]);
  });

  it("Enter on the focused bar does the same, and the event carries the period and the row", () => {
    const host = mountWith(figureOf(barSpec, barRows, ' data-list="#rel"', ""));
    const seen: { period: string; shown: number; row: { releases: number } | null }[] = [];
    host.addEventListener("ui-chart-select", (e) => seen.push((e as CustomEvent<(typeof seen)[number]>).detail));
    press(host, "ArrowRight");
    press(host, "Enter");
    expect(hiddenItems()).toEqual(["r3", "r4"]);
    expect(seen).toEqual([{ period: "2026-09", shown: 2, row: { month: "2026-09", releases: 2 } }]);
  });

  it("Enter with nothing focused leaves the key to the browser", () => {
    const host = mountWith(figureOf(barSpec, barRows, ' data-list="#rel"', ""));
    const event = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
    host.querySelector(".ui-chart-area")?.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    expect(hiddenItems()).toEqual([]);
  });

  it("passes axe with ranges, the hidden table and a selection", async () => {
    const host = mountWith(figureOf(barSpec, barRows, ' data-list="#rel" data-table="sr"', ""));
    press(host, "ArrowRight");
    press(host, "Enter");
    const result = await axe.run(document.body, axeOptions);
    expect(result.violations.map((v) => v.id)).toEqual([]);
  });
});
