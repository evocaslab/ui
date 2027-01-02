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

test("UiSplit: two panes show only when both fit, and a dragged size survives a reload", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 844 });
  await page.goto("/#/full/split");
  const split = page.getByTestId("page-split");
  const separator = split.getByRole("separator");
  await expect(separator).toBeVisible();
  // The same wide window: the narrow box shows one pane.
  await expect(page.getByTestId("narrow-box").getByRole("separator")).toHaveCount(0);
  await expect(page.getByText("The item, not shown.")).toBeHidden();

  const before = Number(await separator.getAttribute("aria-valuenow"));
  const box = await separator.boundingBox();
  if (box === null) throw new Error("the separator has no box");
  await page.mouse.move(box.x + box.width / 2, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 200, box.y + 20, { steps: 4 });
  await page.mouse.up();
  const dragged = Number(await separator.getAttribute("aria-valuenow"));
  expect(dragged).toBeLessThan(before);
  await separator.press("ArrowRight");
  const moved = await separator.getAttribute("aria-valuenow");
  expect(Number(moved)).toBeGreaterThan(dragged);

  await page.reload();
  await expect(separator).toHaveAttribute("aria-valuenow", moved ?? "");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(split.getByRole("separator")).toHaveCount(0);
});

test("the list page has cards, filters and a tab bar on a phone, and the home page links to it", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("link", { name: "List page" }).click();
  await expect(page.getByTestId("shell-tabbar").getByRole("link", { name: "Components" })).toHaveAttribute("href", "#/");
  await expect(page.locator(".ui-list__card").first()).toBeVisible();
  await expect(page.getByTestId("filters-button")).toBeVisible();
});
