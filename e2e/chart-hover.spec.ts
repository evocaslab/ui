// The hover box of `UiChart` and `<ui-chart>` (B-270102-chart-hover-box-clipped-and-squeezed): for the first, the
// highest and the last point, by pointer and by keyboard, the whole box is inside the plot, the label is all there on
// one line, and there is one tooltip (no native one from an SVG <title>). jsdom has no layout, so it is measured here.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { expect, test, type Locator, type Page } from "@playwright/test";

import { renderChart, type ChartRow, type ChartSpec } from "../src/chart/core";

import { openStyled, switchToDark } from "./styled";

const ORIGIN = "http://chart.test";
const fontPin = resolve(process.cwd(), "e2e/visual.css");
const SHOT = { animations: "disabled", caret: "hide", maxDiffPixelRatio: 0.01, stylePath: fontPin } as const;

// The reported chart: twelve weeks, the last bar nearly as tall as the highest one, which reaches the top of the axis.
const VALUES = [310, 420, 380, 610, 720, 900, 1500, 1180, 990, 1240, 1330, 1462];
const weeks: ChartRow[] = VALUES.map((commits, i) => ({ week: new Date(Date.UTC(2026, 9, 11 + 7 * i)).toISOString().slice(0, 10), commits }));
const spec: ChartSpec = {
  kind: "bar",
  title: "Commits per week",
  summary: "Weekly commits.",
  x: { field: "week", label: "Week" },
  y: { field: "commits", label: "Commits" },
};

/** A server-drawn `<ui-chart>` page with the static files of this checkout; nothing else is served. */
async function openStaticChart(page: Page, chartSpec: ChartSpec, rows: ChartRow[]): Promise<Locator> {
  const drawn = renderChart(chartSpec, rows, { width: 320, height: 320, idPrefix: "t", colours: "class" });
  const html = `<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Chart</title><meta name="color-scheme" content="light dark"><link rel="stylesheet" href="/src/static/chart.css">
<script src="/src/static/chart.js" defer></script><style>body { font-family: sans-serif; margin: 0 auto; max-width: 48rem; padding: 1rem; }</style></head>
<body><main><ui-chart><figure><figcaption>${chartSpec.title}</figcaption><div data-ui-chart-plot>${drawn.svg}</div>
<details class="ui-chart-data"><summary>Data table</summary>${drawn.table}</details>
<script type="application/json">${JSON.stringify({ spec: chartSpec, rows })}</script></figure></ui-chart></main></body></html>`;
  await page.route(`${ORIGIN}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/") await route.fulfill({ contentType: "text/html", body: html });
    else if (path === "/src/static/chart.js" || path === "/src/static/chart.css") {
      await route.fulfill({ contentType: path.endsWith(".js") ? "text/javascript" : "text/css", body: readFileSync(resolve(process.cwd(), `.${path}`)) });
    } else await route.fulfill({ status: 404, body: "not found" });
  });
  await page.goto(`${ORIGIN}/`);
  const host = page.locator("ui-chart");
  await expect(host.locator(".ui-chart-area svg.ui-chart-svg")).toBeVisible();
  return host;
}

interface Chart {
  name: string;
  /** Opens the page and returns the chart's root (it holds the plot area, the readout and the data table). */
  open: (page: Page) => Promise<Locator>;
}

const CHARTS: Chart[] = [
  { name: "ui-chart, bars", open: (page) => openStaticChart(page, spec, weeks) },
  ...["lines", "bars"].map(
    (kind, index): Chart => ({
      name: `UiChart, ${kind}`,
      open: async (page) => {
        await openStyled(page, "/#/chart");
        const host = page.locator(".ui-chart-root").nth(index);
        await expect(host.locator(".ui-chart-area svg.ui-chart-svg")).toBeVisible();
        return host;
      },
    }),
  ),
];

/** Where the highest value of the first series stands, read from the data table. */
async function highest(host: Locator): Promise<number> {
  const rows = await host.locator(".ui-chart-data tbody tr").evaluateAll((trs) => trs.map((tr) => Array.from(tr.children, (td) => td.textContent ?? "")));
  const first = rows[0]?.[0] ?? "";
  const values = rows.filter((cells) => cells.length < 3 || cells[0] === first).map((cells) => Number(cells.at(-1)));
  return values.indexOf(Math.max(...values));
}

/** Focus the point by keyboard: Home, End, or arrows from the first. */
async function focusPoint(page: Page, host: Locator, which: "first" | "highest" | "last"): Promise<void> {
  await host.locator(".ui-chart-area").focus();
  await page.keyboard.press(which === "last" ? "End" : "Home");
  if (which !== "highest") return;
  for (let i = await highest(host); i > 0; i -= 1) await page.keyboard.press("ArrowRight");
}

interface Point {
  x: number;
  y: number;
}

/** The focused point in window coordinates (the focus ring's centre). */
async function ringAt(area: Locator): Promise<Point> {
  return area.evaluate((node) => {
    const box = node.getBoundingClientRect();
    const ring = node.querySelector(".ui-chart-overlay circle[r='9']");
    return { x: box.left + Number(ring?.getAttribute("cx")), y: box.top + Number(ring?.getAttribute("cy")) };
  });
}

/** Move the pointer onto a point, with the focus gone so only the pointer drives the box. */
async function hoverPoint(page: Page, host: Locator, which: "first" | "highest" | "last"): Promise<Point> {
  const area = host.locator(".ui-chart-area");
  await area.evaluate((node) => {
    node.scrollIntoView({ block: "center" });
  });
  await focusPoint(page, host, which);
  const at = await ringAt(area);
  await page.keyboard.press("Escape");
  await area.evaluate((node) => {
    (node as HTMLElement).blur(); // reason: the plot area is a div, an HTMLElement
  });
  await page.mouse.move(at.x, at.y + 2);
  return { x: at.x, y: at.y + 2 };
}

/** The one hover box: whole inside the plot, the whole label on one line, not over the point, no second tooltip. */
async function checkBox(host: Locator, point: Point): Promise<void> {
  const tip = host.locator(".ui-chart-tip");
  await expect(tip).toBeVisible();
  await expect(tip).toHaveText((await host.getByRole("status").textContent()) ?? "");
  const seen = await host.locator(".ui-chart-area").evaluate((node, at) => {
    const box = node.querySelector(".ui-chart-tip");
    if (box === null) throw new Error("no hover box");
    const plot = node.getBoundingClientRect();
    const rect = box.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(box);
    let native = node.querySelectorAll("title, [title]").length;
    for (let up: Element | null = node; up !== null; up = up.parentElement) if (up.hasAttribute("title")) native += 1;
    return {
      outside: { left: plot.left - rect.left, top: plot.top - rect.top, right: rect.right - plot.right, bottom: rect.bottom - plot.bottom },
      lines: new Set(Array.from(range.getClientRects(), (line) => Math.round(line.top))).size,
      covers: at.x > rect.left && at.x < rect.right && at.y > rect.top && at.y < rect.bottom,
      clipped: box.scrollWidth - box.clientWidth,
      native,
    };
  }, point);
  for (const [side, by] of Object.entries(seen.outside)) expect.soft(by, `box past the plot's ${side} edge, px`).toBeLessThanOrEqual(0.5);
  expect.soft(seen.lines, "lines of the label").toBe(1);
  expect.soft(seen.clipped, "label cut off, px").toBeLessThanOrEqual(0);
  expect.soft(seen.covers, "box over the point").toBe(false);
  expect.soft(seen.native, "native tooltips (title) on the plot").toBe(0);
}

for (const width of [360, 1280]) {
  for (const chart of CHARTS) {
    test(`${chart.name} at ${String(width)} px: the hover box stays whole inside the plot`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      const host = await chart.open(page);
      for (const which of ["first", "highest", "last"] as const) {
        await test.step(`${which} point, pointer`, async () => {
          await checkBox(host, await hoverPoint(page, host, which));
        });
        await test.step(`${which} point, keyboard`, async () => {
          await page.mouse.move(0, 0);
          await focusPoint(page, host, which);
          await checkBox(host, await ringAt(host.locator(".ui-chart-area")));
        });
      }
    });
  }
}

test("ui-chart keeps the chart's accessible name", async ({ page }) => {
  const host = await openStaticChart(page, spec, weeks);
  await expect(host.locator("svg.ui-chart-svg")).toHaveAccessibleName("Commits per week Weekly commits.");
});

test("ui-chart: the words of the shaded bands show in the same box", async ({ page }) => {
  const rows = weeks.map((row, i) => (i === 3 ? { ...row, commits: null } : row));
  const host = await openStaticChart(page, { ...spec, unfinished: "2026-12-27" }, rows);
  const area = host.locator(".ui-chart-area");
  const band = await area.locator("rect.ui-chart-missing").boundingBox();
  if (band === null) throw new Error("no band of the missing week");
  const at = { x: band.x + band.width / 2, y: band.y + band.height / 2 };
  await page.mouse.move(at.x, at.y);
  await expect(host.locator(".ui-chart-tip")).toHaveText("no data");
  await expect(area.locator("title")).toHaveCount(0);
  const last = await hoverPoint(page, host, "last");
  await expect(host.locator(".ui-chart-tip")).toHaveText("2026-12-27: 1462, not finished");
  await checkBox(host, last);
});

// The pictures of the reported case: the highest and the last bar, both themes.
for (const theme of ["light", "dark"] as const) {
  for (const which of ["highest", "last"] as const) {
    test(`ui-chart shot: ${which} bar, ${theme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      await page.setViewportSize({ width: 360, height: 800 });
      const host = await openStaticChart(page, spec, weeks);
      await hoverPoint(page, host, which);
      await expect(host.locator(".ui-chart-tip")).toBeVisible();
      await expect(host.locator(".ui-chart-area")).toHaveScreenshot(`static-${which}-${theme}.png`, SHOT);
    });

    test(`UiChart shot: ${which} bar, ${theme}`, async ({ page }) => {
      await openStyled(page, "/#/chart");
      if (theme === "dark") await switchToDark(page);
      const host = page.locator(".ui-chart-root").nth(1);
      await hoverPoint(page, host, which);
      await expect(host.locator(".ui-chart-tip")).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await expect(host.locator(".ui-chart-area")).toHaveScreenshot(`vue-${which}-${theme}.png`, SHOT);
    });
  }
}
