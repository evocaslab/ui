// The chart core (src/chart/core.ts): its output equals the fixtures, the contract other renderers test against.
// Regenerate the expected files after a deliberate change with `UPDATE_CHART_FIXTURES=1 npx vitest run tests/chartCore.test.ts`
// and review `git diff src/chart/fixtures`.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { placeTip, POINT_BUDGET, renderChart,type ChartOptions, type ChartRow, type ChartSpec } from "../src/chart/core";

const dir = resolve(process.cwd(), "src/chart/fixtures");
interface Fixture {
  spec: ChartSpec;
  rows: ChartRow[];
  options?: ChartOptions;
}
const names = readdirSync(dir)
  .filter((f) => f.endsWith(".json"))
  .map((f) => f.slice(0, -".json".length));

function load(name: string): Fixture {
  return JSON.parse(readFileSync(resolve(dir, `${name}.json`), "utf8")) as Fixture;
}

describe("fixtures", () => {
  it("cover bar, grouped bar, line, scatter and time series", () => {
    expect(names).toEqual(["bar", "grouped-bar", "labels-fit", "labels-skip", "line", "scatter", "time-bars", "time-series"]);
  });

  for (const name of names) {
    it(`${name}: core output equals the expected svg and table`, () => {
      const fx = load(name);
      const result = renderChart(fx.spec, fx.rows, { idPrefix: name, ...fx.options });
      if (process.env["UPDATE_CHART_FIXTURES"] === "1") {
        writeFileSync(resolve(dir, `${name}.svg`), `${result.svg}\n`);
        writeFileSync(resolve(dir, `${name}.table.html`), `${result.table}\n`);
      }
      expect(`${result.svg}\n`).toBe(readFileSync(resolve(dir, `${name}.svg`), "utf8"));
      expect(`${result.table}\n`).toBe(readFileSync(resolve(dir, `${name}.table.html`), "utf8"));
    });

    it(`${name}: the spec follows the JSON Schema (required keys, enums, no extra keys)`, () => {
      const schema = JSON.parse(readFileSync(resolve(process.cwd(), "src/chart/chartSpec.schema.json"), "utf8")) as {
        required: string[];
        properties: Record<string, { enum?: string[] }>;
        $defs: { axis: { required: string[]; properties: Record<string, { enum?: string[] }> } };
      };
      const spec = load(name).spec as unknown as Record<string, unknown>;
      for (const key of schema.required) expect(spec).toHaveProperty(key);
      for (const key of Object.keys(spec)) expect(Object.keys(schema.properties)).toContain(key);
      expect(schema.properties["kind"]?.enum).toContain(spec["kind"]);
      for (const axisName of ["x", "y"] as const) {
        const axis = spec[axisName] as Record<string, unknown>;
        for (const key of schema.$defs.axis.required) expect(axis).toHaveProperty(key);
        for (const key of Object.keys(axis)) expect(Object.keys(schema.$defs.axis.properties)).toContain(key);
        if (axis["type"] !== undefined) expect(schema.$defs.axis.properties["type"]?.enum).toContain(axis["type"]);
      }
    });
  }

  it("the svg carries a title, a description, labelled axes with units and token colours", () => {
    const fx = load("line");
    const { svg } = renderChart(fx.spec, fx.rows);
    expect(svg).toContain('role="img"');
    expect(svg).toContain("<title");
    expect(svg).toContain("<desc");
    expect(svg).toContain("Recall (%)");
    expect(svg).toContain("var(--ui-chart-1, #0072b2)");
  });

  it("an interactive svg has no native tooltip and keeps the name and the words of the bands", () => {
    const bars: ChartSpec = { kind: "bar", title: "Commits", summary: "Weekly.", x: { field: "k", label: "K" }, y: { field: "v", label: "V" } };
    const { svg } = renderChart(bars, [{ k: "a", v: 1 }, { k: "b", v: null }], { interactive: true });
    expect(svg).not.toContain("<title");
    expect(svg).not.toContain("<desc");
    expect(svg).toContain('aria-label="Commits Weekly."');
    expect(svg).toContain('data-word="no data" pointer-events="all"/>');
  });
});

describe("placeTip", () => {
  const tip = { width: 100, height: 30 };
  const plot = { width: 300, height: 200 };

  it("puts the box above the point, on the side with more room", () => {
    expect(placeTip({ px: 50, py: 100 }, tip, plot)).toEqual({ left: 62, top: 62 });
    expect(placeTip({ px: 290, py: 100 }, tip, plot)).toEqual({ left: 178, top: 62 });
  });

  it("moves it down beside the point under the top edge", () => {
    expect(placeTip({ px: 290, py: 10 }, tip, plot)).toEqual({ left: 178, top: 0 });
  });

  it("takes the other side when the first has no room", () => {
    expect(placeTip({ px: 100, py: 100 }, { width: 180, height: 30 }, plot)).toEqual({ left: 112, top: 62 });
  });

  it("with no room beside, centres it above the point, or below it at the top edge", () => {
    const wide = { width: 280, height: 30 };
    expect(placeTip({ px: 150, py: 100 }, wide, plot)).toEqual({ left: 10, top: 62 });
    expect(placeTip({ px: 150, py: 10 }, wide, plot)).toEqual({ left: 10, top: 22 });
  });
});

describe("direct labels", () => {
  function labels(svg: string): string[] {
    const group = /<g class="ui-chart-labels"[^>]*>(.*?)<\/g>/s.exec(svg)?.[1] ?? "";
    return [...group.matchAll(/<text [^>]*>([^<]*)<\/text>/g)].map((m) => m[1] ?? "");
  }

  it("writes each series name at its last point when it fits in the right margin", () => {
    const fx = load("labels-fit");
    const { svg } = renderChart(fx.spec, fx.rows);
    expect(labels(svg)).toEqual(["Alpha", "Beta"]);
  });

  it("is the same with the legend left to the caller", () => {
    const fx = load("labels-fit");
    expect(labels(renderChart(fx.spec, fx.rows, { legend: "none" }).svg)).toEqual(["Alpha", "Beta"]);
  });

  it("leaves out a name that is too long or would overlap another label; the legend keeps all names", () => {
    const fx = load("labels-skip");
    const { svg, legend } = renderChart(fx.spec, fx.rows);
    expect(labels(svg)).toEqual(["Alpha"]);
    expect(legend).toHaveLength(3);
  });

  it("draws no labels for a hidden series, a single series or a non-line chart", () => {
    const fit = load("labels-fit");
    expect(labels(renderChart(fit.spec, fit.rows, { hidden: ["Beta"] }).svg)).toEqual(["Alpha"]);
    const one = load("line");
    expect(renderChart(one.spec, one.rows).svg).not.toContain("ui-chart-labels");
    const bar = load("grouped-bar");
    expect(renderChart(bar.spec, bar.rows).svg).not.toContain("ui-chart-labels");
  });
});

describe("renderChart", () => {
  const spec: ChartSpec = {
    kind: "line",
    title: "T",
    x: { field: "at", label: "Date", type: "time" },
    y: { field: "v", label: "Value" },
    series: "s",
  };
  const rows: ChartRow[] = [
    { at: "2026-01-01", v: 1, s: "a" },
    { at: "2026-01-02", v: 3, s: "a" },
    { at: "2026-01-03", v: 2, s: "b" },
  ];

  it("is pure: the same input gives the same output", () => {
    expect(renderChart(spec, rows).svg).toBe(renderChart(spec, rows).svg);
  });

  it("a hidden series leaves the drawing and the focusable points, not the table or the legend", () => {
    const all = renderChart(spec, rows);
    const some = renderChart(spec, rows, { hidden: ["b"] });
    expect(all.points.map((p) => p.series)).toContain("b");
    expect(some.points.map((p) => p.series)).not.toContain("b");
    expect(some.table).toBe(all.table);
    expect(some.legend.map((l) => [l.series, l.hidden])).toEqual([["a", false], ["b", true]]);
  });

  it("a zoom keeps only the points in the range", () => {
    const zoom = renderChart(spec, rows, { xRange: [Date.parse("2026-01-01"), Date.parse("2026-01-02")] });
    expect(zoom.points).toHaveLength(2);
    expect(zoom.xDomain).toEqual([Date.parse("2026-01-01"), Date.parse("2026-01-03")]);
  });

  it("colours: 'class' draws every kind with no inline style, and 'style' stays the default", () => {
    const kinds: ChartSpec[] = [
      spec,
      { ...spec, kind: "scatter", x: { field: "v", label: "V", type: "number" } },
      { ...spec, kind: "bar", x: { field: "at", label: "Date" } },
      { ...spec, kind: "grouped-bar", x: { field: "at", label: "Date" } },
    ];
    for (const s of kinds) {
      const classed = renderChart(s, rows, { colours: "class" }).svg;
      expect(classed, s.kind).not.toContain("style=");
      expect(classed, s.kind).toMatch(/class="ui-chart-(fill|stroke)-[1-8]"/);
      expect(renderChart(s, rows).svg, s.kind).toContain('style="');
    }
    const line = renderChart(spec, rows, { colours: "class" }).svg;
    expect(line).toContain('class="ui-chart-stroke-1"');
    expect(line).toContain('class="ui-chart-fill-2"');
  });

  it("escapes markup in titles, labels and cells", () => {
    const bad = renderChart({ ...spec, title: "<b>x</b>" }, [{ at: "2026-01-01", v: 1, s: '"><script>' }]);
    expect(bad.svg).not.toContain("<b>");
    expect(bad.table).not.toContain("<script>");
  });

  it("skips rows with no usable value in the drawing but lists them in the table", () => {
    const r = renderChart(spec, [...rows, { at: "2026-01-04", v: null, s: "a" }]);
    expect(r.points).toHaveLength(3);
    expect(r.table.match(/<tr>/g)).toHaveLength(5);
  });
});

describe("POINT_BUDGET", () => {
  const spec: ChartSpec = { kind: "line", title: "T", x: { field: "x", label: "X", type: "number" }, y: { field: "y", label: "Y" } };
  const make = (n: number): ChartRow[] => Array.from({ length: n }, (_, i) => ({ x: i, y: (i * 7) % 13 }));

  it("is a positive whole number", () => {
    expect(Number.isInteger(POINT_BUDGET)).toBe(true);
    expect(POINT_BUDGET).toBeGreaterThan(0);
  });

  it("is quiet at the budget and warns, naming the alternatives, one mark above it", () => {
    expect(renderChart(spec, make(POINT_BUDGET)).warnings).toEqual([]);
    const over = renderChart(spec, make(POINT_BUDGET + 1)).warnings;
    expect(over).toHaveLength(1);
    expect(over[0]).toMatch(/ECharts, uPlot/);
  });
});

describe("a fixed end beyond all the data", () => {
  it.each([{ min: 10 }, { max: -10 }])("still draws a scale (%o)", (bound) => {
    const spec: ChartSpec = { kind: "line", title: "T", x: { field: "x", label: "X" }, y: { field: "y", label: "Y", ...bound } };
    expect(renderChart(spec, [{ x: 1, y: 1 }]).svg).not.toContain("NaN");
  });
});

describe("a time axis whose min is past the data", () => {
  it("still has ticks", () => {
    const spec: ChartSpec = { kind: "line", title: "T", x: { field: "at", label: "At", type: "time", min: Date.parse("2026-12-01") }, y: { field: "y", label: "Y" } };
    const result = renderChart(spec, [{ at: "2026-11-01", y: 1 }]);
    const [lo, hi] = result.xShown ?? [0, 0];
    expect(lo).toBeLessThan(hi);
    expect(result.svg).toMatch(/>2026-1[12]-\d\d[ <]/);
  });
});
