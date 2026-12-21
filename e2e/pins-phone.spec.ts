// The pins bar on a phone (R-2612031110-9ef1): at 360 px it is one 44 px button named by the current pin that opens a
// list; at 1024 px the chips stay. jsdom has no layout or media queries, so the boxes are measured here.
import { expect, test, type Page } from "@playwright/test";

import { expectBaselineFont } from "./baseline-font";
import { fontPin, snapToPixel } from "./element-shot";
import { openStyled } from "./styled";

async function open(page: Page, width: number): Promise<void> {
  await page.setViewportSize({ width, height: 700 });
  await openStyled(page, "/#/pins");
  await expect(page.locator(".ui-pins").first()).toBeVisible();
}

for (const scheme of ["light", "dark"] as const) {
  test.describe(scheme, () => {
    test.use({ colorScheme: scheme });

    test("360 px: one 44 px button, an open list that fits, no sideways scroll", async ({ page }) => {
      await open(page, 360);
      const bar = page.locator(".ui-pins").first();
      const button = bar.locator(".ui-pins__collapse-btn");
      await expect(button).toBeVisible();
      expect((await button.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
      await button.click();
      const list = bar.locator(".ui-pins__list");
      await expect(list).toBeVisible();
      const box = await list.boundingBox();
      expect((box?.x ?? -1) + (box?.width ?? 0)).toBeLessThanOrEqual(360);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      await expectBaselineFont(page);
      await snapToPixel(bar);
      await expect(bar).toHaveScreenshot(`pins-phone-${scheme}.png`, { maxDiffPixelRatio: 0.01, stylePath: fontPin });
    });

    test("768 px: the chips stay in a row, no sideways scroll", async ({ page }) => {
      await open(page, 768);
      await expect(page.locator(".ui-pins__collapse-btn")).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      await expectBaselineFont(page);
      const tablet = page.locator(".ui-pins").first();
      await snapToPixel(tablet);
      await expect(tablet).toHaveScreenshot(`pins-tablet-${scheme}.png`, { maxDiffPixelRatio: 0.01, stylePath: fontPin });
    });
  });
}

test("1024 px: the chips stay in a row", async ({ page }) => {
  await open(page, 1024);
  await expect(page.locator(".ui-pins__collapse-btn")).toHaveCount(0);
  await expect(page.locator(".ui-pins__link").first()).toBeVisible();
});
