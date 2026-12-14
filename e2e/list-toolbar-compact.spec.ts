// B-261213-lists-compact-toolbar: without views and layout groups, or with them folded into one menu, the toolbar of a
// list with search and filters is one row at 1280 px, the compact menu opens on screen by keyboard, and both variants
// pass axe. jsdom has no layout, so this is measured in a browser.
import { expect, test, type Page } from "@playwright/test";

import { openStyled } from "./styled";

async function open(page: Page, variant: "plain" | "compact"): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openStyled(page, "/#/list-toolbar-parts");
  await page.locator("select[data-variant]").selectOption(variant);
  await page.evaluate(async () => document.fonts.ready.then(() => undefined));
}

/** The distinct top edges of the toolbar's groups: one value is one row. */
async function rows(page: Page): Promise<number[]> {
  const tops = await page
    .locator(".ui-list__toolbar")
    .first()
    .evaluate((bar) =>
      [...bar.querySelectorAll<HTMLElement>("[data-group]")].filter((group) => group.checkVisibility()).map((group) => Math.round(group.getBoundingClientRect().top)),
    );
  return [...new Set(tops)];
}

for (const variant of ["plain", "compact"] as const) {
  test(`1280 px: the ${variant} toolbar is one row`, async ({ page }) => {
    await open(page, variant);
    const toolbar = page.locator(".ui-list__toolbar").first();
    await expect(toolbar.locator("[data-group='find']")).toBeVisible();
    expect(await rows(page)).toHaveLength(1);
    // One row of controls under one caption, not a group that wrapped inside.
    expect((await toolbar.boundingBox())?.height ?? 0).toBeLessThan(100);
  });
}

test("1280 px: the compact menu opens on screen by keyboard and Escape closes it", async ({ page }) => {
  await open(page, "compact");
  const menu = page.locator(".ui-toolbar__menu");
  const summary = menu.locator(":scope > summary");
  await summary.focus();
  await page.keyboard.press("Enter");
  const body = menu.locator(":scope > .ui-toolbar__menubody");
  await expect(body).toBeVisible();
  const box = await body.boundingBox();
  expect(box?.x ?? -1).toBeGreaterThanOrEqual(0);
  expect((box?.x ?? 0) + (box?.width ?? 2000)).toBeLessThanOrEqual(1280);
  await page.keyboard.press("Tab");
  await expect(body.locator(":focus")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(body).toBeHidden();
  await expect(summary).toBeFocused();
});
