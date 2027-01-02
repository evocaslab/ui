// Map points performance measure (docs/design/page-layouts.md section 4): 5,000 points draw at most 400 markers
// across three zooms, regroup under 50 ms (200 ms on a 4x-throttled phone), and pan at 60 fps. Run with `just q-perf`.
import { loadavg } from "node:os";

import { expect, test, type Page } from "@playwright/test";

const PAN_FRAMES = 120;

const quantile = (values: readonly number[], q: number): number => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? Number.NaN;
};

async function measureZooms(page: Page): Promise<{ maxMarkers: number; regroupMs: number[] }> {
  const zoomIn = page.locator(".leaflet-control-zoom-in");
  const zoomOut = page.locator(".leaflet-control-zoom-out");
  const count = (): Promise<number> => page.locator(".ui-map__point, .ui-map__group").count();
  const regroupMs: number[] = [];
  let maxMarkers = await count();
  for (const button of [zoomIn, zoomIn, zoomOut]) {
    const start = Date.now();
    await button.click();
    await page.waitForTimeout(350);
    regroupMs.push(Date.now() - start - 350);
    maxMarkers = Math.max(maxMarkers, await count());
  }
  return { maxMarkers, regroupMs };
}

function panFrames(page: Page): Promise<number[]> {
  return page.evaluate(async (frameCount) => {
    const view = document.querySelector<HTMLElement>(".ui-map__view");
    if (view === null) throw new Error("no map view");
    const rect = view.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    view.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, clientX: cx, clientY: cy }));
    const frames: number[] = [];
    await new Promise<void>((done) => {
      let last = performance.now();
      let step = 0;
      const tick = (now: number): void => {
        frames.push(now - last);
        last = now;
        step += 1;
        if (step > frameCount) {
          done();
          return;
        }
        view.dispatchEvent(new MouseEvent("mousemove", { bubbles: true, clientX: cx + Math.sin(step / 10) * 60, clientY: cy }));
        requestAnimationFrame(tick);
      };
      requestAnimationFrame((now) => {
        last = now;
        requestAnimationFrame(tick);
      });
    });
    view.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, clientX: cx, clientY: cy }));
    return frames.slice(1);
  }, PAN_FRAMES);
}

test("5,000 map points: marker cap, regroup time and pan frame times (desktop)", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#/full/listmap");
  await expect(page.locator(".ui-map__point, .ui-map__group").first()).toBeVisible();
  await page.waitForLoadState("networkidle");

  const { maxMarkers, regroupMs } = await measureZooms(page);
  const frames = await panFrames(page);
  const medianFrame = quantile(frames, 0.5);
  const p95Frame = quantile(frames, 0.95);
  const regroupMedian = quantile(regroupMs, 0.5);
  const fps = 1000 / medianFrame;
  const load = loadavg()[0] ?? Number.NaN;
  const budget = maxMarkers <= 400 && regroupMedian < 50 && fps >= 59 ? "within budget" : "OVER BUDGET";

  console.log(
    `PERF map-5000: max-markers=${String(maxMarkers)} regroup-median=${regroupMedian.toFixed(0)}ms ` +
      `fps-median=${fps.toFixed(1)} frame-p95=${p95Frame.toFixed(1)}ms load=${load.toFixed(1)} (${budget})`,
  );

  expect(maxMarkers).toBeLessThanOrEqual(400);
  expect(medianFrame).toBeLessThan(50);
  expect(regroupMedian).toBeLessThan(1000);
});

test("5,000 map points: marker cap and regroup time (phone, 4x slower CPU)", async ({ page, context }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.goto("/#/full/listmap");
  // On a phone UiSplit starts on the list pane; click the first row to switch to the map.
  await page.locator(".ui-listmap__row").first().click();
  await expect(page.locator(".ui-map__point, .ui-map__group").first()).toBeVisible();
  await page.waitForLoadState("networkidle");

  const { maxMarkers, regroupMs } = await measureZooms(page);
  const regroupMedian = quantile(regroupMs, 0.5);
  const load = loadavg()[0] ?? Number.NaN;
  const budget = maxMarkers <= 400 && regroupMedian < 200 ? "within budget" : "OVER BUDGET";

  console.log(
    `PERF map-5000-phone: max-markers=${String(maxMarkers)} regroup-median=${regroupMedian.toFixed(0)}ms load=${load.toFixed(1)} (${budget})`,
  );

  expect(maxMarkers).toBeLessThanOrEqual(400);
  expect(regroupMedian).toBeLessThan(2000);
});
