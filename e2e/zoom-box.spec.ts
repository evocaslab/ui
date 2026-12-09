// UiZoomBox in a real browser: jsdom has no layout, so the picture's size, the scroll that keeps the centre in place and
// the arrow-key pan are measured here.
import { expect, test } from "@playwright/test";

import { openStyled } from "./styled";

test("zoom in widens the picture about the centre, arrows pan it, reset brings it back", async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 700 });
  await openStyled(page, "/#/zoom-box");
  const box = page.getByTestId("zoom-box");
  const svg = box.locator("svg");
  const width = await box.evaluate((element) => element.clientWidth);
  expect(Math.abs(((await svg.boundingBox())?.width ?? 0) - width)).toBeLessThanOrEqual(1);

  await page.getByRole("button", { name: "Zoom in" }).click();
  await expect(page.getByTestId("zoom-level")).toHaveText("125 %");
  await expect.poll(async () => (await svg.boundingBox())?.width ?? 0).toBeCloseTo(width * 1.25, 0);
  // The centre stays put: (0 + w/2) * 1.25 - w/2.
  await expect.poll(() => box.evaluate((element) => element.scrollLeft)).toBeCloseTo(width * 0.125, -1);

  await box.focus();
  const before = await box.evaluate((element) => element.scrollLeft);
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => box.evaluate((element) => element.scrollLeft)).toBeGreaterThan(before);

  await page.keyboard.press("0");
  await expect(page.getByTestId("zoom-level")).toHaveText("100 %");
  await expect.poll(() => box.evaluate((element) => element.scrollLeft)).toBe(0);
  await expect(box).toBeFocused();
});

test("Ctrl + wheel zooms the box, not the page", async ({ page }) => {
  await openStyled(page, "/#/zoom-box");
  const box = page.getByTestId("zoom-box");
  await box.hover();
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -200);
  await page.keyboard.up("Control");
  await expect(page.getByTestId("zoom-level")).not.toHaveText("100 %");
});
