// The activity log on a phone: a time breaks into its date and clock parts at worst, never one word per line.
// jsdom has no layout, so the line boxes are measured here.
import { expect, test } from "@playwright/test";

test("360 px: every time in the log stays on one line", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/#/audit-log");
  const times = page.locator(".ui-audit time");
  await expect(times.first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const lines = await times.evaluateAll((elements) => elements.map((element) => element.getClientRects().length));
  expect(lines).toEqual(lines.map(() => 1));
});
