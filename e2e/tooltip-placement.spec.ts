// A focused icon button's tooltip in a stacked list never covers an adjacent row's button (B-261221-tooltip-covers-next-row).
// jsdom has no layout, so overlap is measured and shot here on the tooltip demo page's stacked list example.
import { resolve } from "node:path";

import { expect, test } from "@playwright/test";

import { openStyled } from "./styled";

const fontPin = resolve(process.cwd(), "e2e/visual.css");

function overlaps(a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

test("focused button tooltip never covers an adjacent row's button", async ({ page }) => {
  await openStyled(page, "/#/tooltip");
  const list = page.locator('[data-demo-state="tooltip-stacked-list"]');
  const buttons = list.getByRole("button");
  await expect(buttons).toHaveCount(3);

  const count = await buttons.count();
  for (let i = 0; i < count; i += 1) {
    await buttons.nth(i).focus();
    const bubble = list.locator('[role="tooltip"]:not([hidden])');
    await expect(bubble).toHaveCount(1);
    const bubbleBox = await bubble.boundingBox();
    expect(bubbleBox, `row ${String(i)} tooltip box`).not.toBeNull();
    if (bubbleBox === null) continue;

    for (let j = 0; j < count; j += 1) {
      if (j === i) continue;
      const otherBox = await buttons.nth(j).boundingBox();
      expect(otherBox, `row ${String(j)} button box`).not.toBeNull();
      if (otherBox === null) continue;
      expect(overlaps(bubbleBox, otherBox), `row ${String(i)} tooltip overlaps row ${String(j)} button`).toBe(false);
    }
  }

  // Focus the middle row so the screenshot shows both adjacent rows (previous and next) stay uncovered.
  await buttons.nth(1).focus();
  await expect(list.locator('[role="tooltip"]:not([hidden])')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await expect(list).toHaveScreenshot("tooltip-stacked-list.png", {
    animations: "disabled",
    caret: "hide",
    maxDiffPixelRatio: 0.01,
    stylePath: fontPin,
  });
});
