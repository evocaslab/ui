// B-270101-brand-lockup-logo-size-and-wrapping: `logo-size` sizes a plain logo (here a `<picture>`), and a long tagline
// wraps instead of pushing a phone's page wider. Measured in a browser; jsdom has no layout.
import { expect, test } from "@playwright/test";

import { openStyled } from "./styled";

test("360 px: the logo has the asked size and the tagline wraps", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await openStyled(page, "/#/brand");
  const brand = page.locator(".brand-sized");
  for (const box of [brand.locator(".ui-brand__logo"), brand.locator(".ui-brand__logo img")]) {
    await expect(box).toHaveCSS("width", "48px");
    await expect(box).toHaveCSS("height", "48px");
  }
  // One line is about 1.2 font sizes high, so more than two font sizes means it wrapped.
  const lines = await brand.locator(".ui-brand__tagline").evaluate((el) => el.getBoundingClientRect().height / Number.parseFloat(getComputedStyle(el).fontSize));
  expect(lines).toBeGreaterThan(2);
  const right = await brand.evaluate((el) => el.getBoundingClientRect().right);
  expect(right).toBeLessThanOrEqual(360);
});
