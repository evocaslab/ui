// Every whole-page example (demo/full/*.vue): no demo frame, no sideways scroll from phone to wide screen, and axe
// passes in light and dark.
import { readdirSync } from "node:fs";

import { expect, test } from "@playwright/test";

import { settledViolations } from "./axeRun";

const slugs = readdirSync(new URL("../demo/full", import.meta.url))
  .filter((file) => file.endsWith(".vue"))
  .map((file) => file.slice(0, -".vue".length).toLowerCase());

for (const slug of slugs) {
  for (const theme of ["light", "dark"] as const) {
    test.describe(`full page ${slug}, ${theme}`, () => {
      test.use({ colorScheme: theme });

      for (const width of [390, 768, 1440, 1920]) {
        test(`${String(width)} px: fits and has no violations`, async ({ page }) => {
          await page.setViewportSize({ width, height: 844 });
          await page.goto(`/#/full/${slug}`);
          await expect(page.locator(".ui-shell h1")).toBeVisible();
          await expect(page.locator(".v-navigation-drawer")).toHaveCount(0);
          await expect(page.locator(`.v-theme--${theme}`).first()).toBeAttached();
          await page.waitForLoadState("networkidle");
          expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
          expect(await settledViolations(page)).toEqual([]);
        });
      }
    });
  }
}

test("the list page has cards, filters and a tab bar on a phone, and the home page links to it", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("link", { name: "List page" }).click();
  await expect(page.getByTestId("shell-tabbar").getByRole("link", { name: "Components" })).toHaveAttribute("href", "#/");
  await expect(page.locator(".ui-list__card").first()).toBeVisible();
  await expect(page.getByRole("button", { name: /^Filters/u })).toBeVisible();
});
