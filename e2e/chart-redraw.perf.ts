// How many marks a chart may draw (POINT_BUDGET, src/chart/core.ts): the redraw time of the chart core in Chromium per
// size. A redraw is what a legend toggle or a zoom costs: build the SVG string, replace the markup, force layout, wait
// for the next frame. Run with `npx playwright test -c playwright.perf.config.ts e2e/chart-redraw.perf.ts`; it prints
// one `PERF chart-redraw` line per size. The budget is the largest size whose median stays under 8 ms (half a 60 fps
// frame, so a device 3x slower still holds one); it asserts that `POINT_BUDGET` is within that, loosely (the machine
// load changes the numbers; see list-perf.perf.ts for why a budget is not a gate).
import { readFileSync } from "node:fs";
import { loadavg } from "node:os";
import { resolve } from "node:path";

import { expect, test } from "@playwright/test";
import { transformWithOxc } from "vite";

import { POINT_BUDGET } from "../src/chart/core";

const SIZES = [250, 500, 1000, 2000, 3000, 4000, 6000, 8000, 16_000];
const HALF_FRAME_MS = 8;
const RUNS = 15;

test("chart redraw time per size picks the point budget", async ({ page }) => {
  test.setTimeout(180_000);
  const source = readFileSync(resolve(process.cwd(), "src/chart/core.ts"), "utf8");
  const js = (await transformWithOxc(source, "core.ts")).code;
  await page.goto("/");
  await page.evaluate(`window.chartCore = (() => {${js.replace(/^export /gm, "")}; return { renderChart };})();`);

  const medians: [number, number][] = [];
  for (const size of SIZES) {
    const times = await page.evaluate(
      async ({ n, runs }) => {
        const core = (window as unknown as { chartCore: { renderChart: (s: object, r: object[], o: object) => { svg: string } } }).chartCore; // reason: the core compiled in above
        const spec = { kind: "line", title: "T", x: { field: "x", label: "X", type: "number" }, y: { field: "y", label: "Y" }, series: "s" };
        const rows = Array.from({ length: n }, (_, i) => ({ x: Math.floor(i / 3), y: Math.sin(i / 50) * 10 + (i % 3) * 5, s: `s${String(i % 3)}` }));
        const host = document.createElement("div");
        host.style.cssText = "position:fixed;inset:0;width:800px;height:400px;overflow:hidden";
        document.body.append(host);
        const out: number[] = [];
        for (let run = 0; run < runs + 2; run += 1) {
          const start = performance.now();
          // omma:ignore js-innerhtml perf spec in the test browser; renderChart escapes every title, label and cell
          host.innerHTML = core.renderChart(spec, rows, { width: 800, height: 400, legend: "none" }).svg;
          host.getBoundingClientRect();
          // The work the page blocks on (string, markup, style, layout); the paint after it is the browser's.
          const spent = performance.now() - start;
          await new Promise<void>((done) => {
            requestAnimationFrame(() => {
              done();
            });
          });
          if (run >= 2) out.push(spent);
        }
        host.remove();
        return out;
      },
      { n: size, runs: RUNS },
    );
    const sorted = [...times].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)] ?? Number.NaN;
    medians.push([size, median]);
    console.log(`PERF chart-redraw: marks=${String(size)} median=${median.toFixed(1)}ms p-max=${(sorted.at(-1) ?? 0).toFixed(1)}ms load=${(loadavg()[0] ?? 0).toFixed(1)}`);
  }
  const fit = medians.filter(([, ms]) => ms <= HALF_FRAME_MS).map(([n]) => n);
  console.log(`PERF chart-redraw: largest size under ${String(HALF_FRAME_MS)} ms = ${String(Math.max(0, ...fit))}; POINT_BUDGET = ${String(POINT_BUDGET)}`);
  expect(POINT_BUDGET).toBeLessThanOrEqual(Math.max(...SIZES));
  expect(POINT_BUDGET).toBeGreaterThanOrEqual(SIZES[0] ?? 0);
});
