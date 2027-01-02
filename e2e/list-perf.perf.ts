// The list engine's performance budget (B-261124-list-engine-ux-features): the 10 000-row demo table scrolls at
// 60 fps and a filter change re-renders under 100 ms. This is the recorded measure; run it with `just q-perf`.
//
// Why it is not in the gate: frame times depend on the machine and its load (the dev machine often runs at a load
// average of 30+ with parallel gates), so the budget itself (60 fps, 100 ms) cannot be asserted without flaking. The
// file is named `*.perf.ts`, outside the default `*.spec.ts` match, and only `playwright.perf.config.ts` picks it up
// (one worker). It asserts a loose sanity bound only (median frame under 50 ms, a filter change under 1 s), which
// catches a real regression such as virtual rows switched off, and prints one result line with the numbers and the
// load average, to compare with the budget by eye or in a backlog hand-back.
import { loadavg } from "node:os";

import { expect, test, type Page } from "@playwright/test";

const SCROLL_FRAMES = 600;

interface ScrollMeasure {
  frames: number[];
  rendered: number;
}

/** Scroll the table box from top to bottom in `SCROLL_FRAMES` equal steps, one per animation frame, and return the
 * time between frames (ms) and the most rows that were in the DOM at once. */
function scrollThrough(page: Page): Promise<ScrollMeasure> {
  return page.evaluate(async (count) => {
    const box = document.querySelector<HTMLElement>(".ui-list__scroll");
    if (box === null) throw new Error("no scroll box");
    const step = (box.scrollHeight - box.clientHeight) / count;
    const frames: number[] = [];
    let rendered = 0;
    await new Promise<void>((done) => {
      let last = performance.now();
      let at = 0;
      const tick = (now: number): void => {
        frames.push(now - last);
        last = now;
        rendered = Math.max(rendered, box.querySelectorAll("tbody tr.ui-list__row").length);
        at += 1;
        if (at > count) {
          done();
          return;
        }
        box.scrollTop = step * at;
        requestAnimationFrame(tick);
      };
      requestAnimationFrame((now) => {
        last = now;
        box.scrollTop = 0;
        requestAnimationFrame(tick);
      });
    });
    // The first frame waits for the scroll start; leave it out.
    return { frames: frames.slice(1), rendered };
  }, SCROLL_FRAMES);
}

/** Click a quick filter chip and time it until the table shows `rowCount` rows and the frame after it is painted. */
function timeFilter(page: Page, testId: string, rowCount: number): Promise<number> {
  return page.evaluate(
    async ({ id, expected }) => {
      const button = document.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`);
      const table = document.querySelector<HTMLElement>(".ui-list__scroll table");
      if (button === null || table === null) throw new Error("no chip or table");
      const painted = (): Promise<void> =>
        new Promise((done) => {
          requestAnimationFrame(() => setTimeout(done, 0));
        });
      const start = performance.now();
      button.click();
      await painted();
      while (table.getAttribute("aria-rowcount") !== String(expected + 1)) {
        if (performance.now() - start > 10_000) throw new Error(`still ${String(table.getAttribute("aria-rowcount"))} rows`);
        await painted();
      }
      return performance.now() - start;
    },
    { id: testId, expected: rowCount },
  );
}

const quantile = (values: readonly number[], q: number): number => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? Number.NaN;
};

test("10 000 rows: scroll frame times and filter re-render time", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/#/list-performance");
  const table = page.locator(".ui-list__scroll table");
  await expect(table).toHaveAttribute("aria-rowcount", "10001");
  await page.waitForLoadState("networkidle");

  // A short warm-up pass (JIT, first layout of the row window), then the measured pass.
  await scrollThrough(page);
  const scroll = await scrollThrough(page);
  const median = quantile(scroll.frames, 0.5);
  const p95 = quantile(scroll.frames, 0.95);

  // Open: every third row (3334); Closed: 3333; Closed again clears the filter (10 000). Median of the changes.
  const filter: number[] = [];
  for (let round = 0; round < 3; round += 1) {
    filter.push(await timeFilter(page, "quick-open", 3334));
    filter.push(await timeFilter(page, "quick-closed", 3333));
    filter.push(await timeFilter(page, "quick-closed", 10_000));
  }
  const filterMedian = quantile(filter, 0.5);
  const filterMax = Math.max(...filter);

  const load = loadavg()[0] ?? Number.NaN;
  const fps = 1000 / median;
  const budget = fps >= 59 && filterMedian < 100 ? "within budget" : "OVER BUDGET";
  // One result line (the recipe greps for it).
  console.log(
    `PERF list-10000: fps-median=${fps.toFixed(1)} frame-p95=${p95.toFixed(1)}ms filter-median=${filterMedian.toFixed(0)}ms ` +
      `filter-max=${filterMax.toFixed(0)}ms rows-in-dom=${String(scroll.rendered)} load=${load.toFixed(1)} (${budget})`,
  );

  // Loose bounds only (see the header): virtual rows on, no stall.
  expect(scroll.rendered).toBeLessThan(200);
  expect(median).toBeLessThan(50);
  expect(filterMedian).toBeLessThan(1000);
});

/** Press "Show 200 more" or a quick filter and time it until the cards show the result and a frame is painted. */
function timeCards(page: Page, act: "more" | "filter"): Promise<number> {
  return page.evaluate(async (kind) => {
    const button = document.querySelector<HTMLButtonElement>(kind === "more" ? "[data-show-more]" : '[data-testid="quick-open"]');
    if (button === null) throw new Error(`no ${kind} button`);
    const cards = (): Element[] => [...document.querySelectorAll(".ui-list__card")];
    const done = (): boolean => (kind === "more" ? cards().length === 400 : cards().every((card) => !/closed|waiting/.test(card.textContent)));
    const painted = (): Promise<void> =>
      new Promise((next) => {
        requestAnimationFrame(() => setTimeout(next, 0));
      });
    const start = performance.now();
    button.click();
    await painted();
    while (!done()) {
      if (performance.now() - start > 10_000) throw new Error(`${kind}: ${String(cards().length)} cards`);
      await painted();
    }
    return performance.now() - start;
  }, act);
}

test("10 000 rows as cards: first cards, Show 200 more and filter (phone, 4x slower CPU)", async ({ page, context }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const start = Date.now();
  await page.goto("/#/list-performance?view=cards");
  const cards = page.locator(".ui-list__card");
  await expect(cards).toHaveCount(200, { timeout: 60_000 });
  const first = Date.now() - start;
  await page.waitForLoadState("networkidle");
  const more = await timeCards(page, "more");
  const filter = await timeCards(page, "filter");
  await expect(cards).toHaveCount(200);

  const load = loadavg()[0] ?? Number.NaN;
  const budget = filter < 200 ? "within budget" : "OVER BUDGET";
  console.log(
    `PERF cards-10000-phone: first-200=${first.toFixed(0)}ms more-200=${more.toFixed(0)}ms ` +
      `filter=${filter.toFixed(0)}ms load=${load.toFixed(1)} (${budget})`,
  );

  expect(filter).toBeLessThan(2000);
});
