// B-261206-polish-list-selection-and-view-button: the folded "View" menu button shows below 820 px only, and then keeps
// the control height. Above it the button was visible and stretched to the row height (about 80 px), because
// `.ui-toolbar summary.ui-list__btn` out-weighed the rule that hides it.
import { expect, test } from "@playwright/test";

import { openStyled } from "./styled";

async function viewButton(page: import("@playwright/test").Page, width: number) {
  await page.setViewportSize({ width, height: 900 });
  await openStyled(page, "/#/list-group-edit");
  const toolbar = page.locator(".ui-toolbar").first();
  await expect(toolbar).toBeVisible();
  await page.evaluate(async () => document.fonts.ready.then(() => undefined));
  return { toolbar, view: toolbar.locator(".ui-viewmenu > summary") };
}

test("1100 px: the folded View button is hidden, the layout groups show", async ({ page }) => {
  const { toolbar, view } = await viewButton(page, 1100);
  await expect(view).toBeHidden();
  await expect(toolbar.locator("[data-group='layout']")).toBeVisible();
});

test("700 px: the View button is one control high, not as tall as its row", async ({ page }) => {
  const { toolbar, view } = await viewButton(page, 700);
  await expect(view).toBeVisible();
  const control = await toolbar.evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue("--ui-list-control-h")) * 16);
  const box = await view.boundingBox();
  expect(box?.height ?? 0, "View button height").toBeLessThanOrEqual(Math.max(control, 44) + 1);
});
