// Missing values, stacked kinds and the unfinished day of the chart core.
import { describe, expect, it } from "vitest";

import { renderChart, type ChartRow, type ChartSpec } from "../src/chart/core";

const days: ChartSpec = { kind: "line", title: "Orders", x: { field: "day", label: "Day", type: "time", every: "day" }, y: { field: "n", label: "Orders" } };
// 3 January has no row at all.
const gapRows: ChartRow[] = [
  { day: "2027-01-01", n: 4 },
  { day: "2027-01-02", n: 5 },
  { day: "2027-01-04", n: 6 },
  { day: "2027-01-05", n: 7 },
];

const stack: ChartSpec = { kind: "stacked-area", title: "By channel", x: { field: "day", label: "Day" }, y: { field: "n", label: "Orders" }, series: "channel" };
function channelRows(phone: readonly (number | null)[]): ChartRow[] {
  return phone.flatMap((n, i) => [
    { day: `d${String(i)}`, channel: "web", n: 10 },
    { day: `d${String(i)}`, channel: "phone", n },
  ]);
}

function linePath(svg: string): string {
  return /<path data-series="[^"]*" d="([^"]*)"/.exec(svg)?.[1] ?? "";
}
function count(svg: string, part: string): number {
  return svg.split(part).length - 1;
}

describe("missing values", () => {
  it("breaks a line at a day without a row and says no data in the table", () => {
    const result = renderChart(days, gapRows);
    expect(count(linePath(result.svg), "M")).toBe(2);
    expect(result.table).toContain("<td>2027-01-03</td><td>no data</td>");
    expect(result.points).toHaveLength(4);
  });

  it("breaks a line at a blank value, never drawing it as 0", () => {
    const rows: ChartRow[] = [{ day: "a", n: 4 }, { day: "b", n: null }, { day: "c", n: 6 }];
    const result = renderChart({ ...days, x: { field: "day", label: "Day" } }, rows, { words: { noData: "nothing" } });
    expect(count(linePath(result.svg), "M")).toBe(2);
    expect(result.table).toContain("<td>b</td><td>nothing</td>");
    expect(result.table).not.toContain("<td>0</td>");
  });

  it("keeps a line whole when two series are measured at different times", () => {
    const rows: ChartRow[] = [
      { day: "2027-01-01", s: "a", n: 1 },
      { day: "2027-01-02", s: "b", n: 2 },
      { day: "2027-01-03", s: "a", n: 3 },
    ];
    const result = renderChart({ ...days, x: { field: "day", label: "Day", type: "time" }, series: "s" }, rows);
    expect(count(linePath(result.svg), "M")).toBe(1);
  });

  it("marks the empty column of a bar chart", () => {
    const result = renderChart({ ...days, kind: "bar" }, gapRows);
    expect(count(result.svg, 'class="ui-chart-missing"')).toBe(1);
  });
});

describe("stacked charts", () => {
  it("puts bar segments on top of each other and scales to the totals", () => {
    const result = renderChart({ ...stack, kind: "stacked-bar" }, channelRows([30]));
    const rects = [...result.svg.matchAll(/<rect data-series="[^"]*" x="([^"]*)" y="([^"]*)" width="[^"]*" height="([^"]*)"/g)];
    expect(rects).toHaveLength(2);
    const [web, phone] = rects;
    expect(phone?.[1]).toBe(web?.[1]);
    expect(Number(phone?.[2]) + Number(phone?.[3])).toBeCloseTo(Number(web?.[2]), 1);
    expect(result.svg).toContain(">40</text>");
  });

  it("breaks the whole stack where one visible series has no value", () => {
    const rows = channelRows([1, 2, null, 4, 5]);
    const result = renderChart(stack, rows);
    expect(count(result.svg, '<polygon data-series="web"')).toBe(2);
    expect(count(result.svg, 'class="ui-chart-missing"')).toBe(1);
    const hidden = renderChart(stack, rows, { hidden: ["phone"] });
    expect(count(hidden.svg, '<polygon data-series="web"')).toBe(1);
  });

  it("draws one position between two gaps as a thin bar", () => {
    const result = renderChart(stack, channelRows([null, 2, null]));
    const points = /<polygon data-series="web" points="([^"]*)"/.exec(result.svg)?.[1] ?? "";
    expect(points.split(" ")).toHaveLength(4);
  });

  it("warns about negative values", () => {
    expect(renderChart(stack, channelRows([-1])).warnings.join()).toContain("0 or more");
  });
});

describe("the unfinished day", () => {
  it("shades it and says so in the point and the table", () => {
    const result = renderChart({ ...days, unfinished: "2027-01-05" }, gapRows);
    expect(result.svg).toContain('class="ui-chart-unfinished"');
    expect(result.points.at(-1)?.label).toContain("not finished");
    expect(result.table).toContain("<td>2027-01-05 (not finished)</td><td>7</td>");
  });

  it("marks nothing when the value is not on the axis", () => {
    expect(renderChart({ ...days, unfinished: "2030-01-01" }, gapRows).svg).not.toContain("ui-chart-unfinished");
  });
});
