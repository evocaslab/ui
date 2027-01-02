// The auto-refresh interval of a saved view and the hidden-tab pause, in a real browser (B-261204-ui-saved-view-auto-refresh).
import { expect, test, type Page } from "@playwright/test";

import { openStyled } from "./styled";

async function hide(page: Page, hidden: boolean): Promise<void> {
  await page.evaluate((value) => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (value ? "hidden" : "visible") });
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden);
}

test("a hidden tab pauses polling and refreshes once on return", async ({ page }) => {
  await page.clock.install();
  await openStyled(page, "/#/list-views");
  const count = page.getByTestId("refresh-count");
  await expect(count).toHaveText("Refreshed 0 times.");
  await page.getByLabel("Auto-refresh").selectOption("60");
  await page.clock.runFor(60_000);
  await expect(count).toHaveText("Refreshed 1 times.");
  await hide(page, true);
  await page.clock.runFor(180_000);
  await expect(count).toHaveText("Refreshed 1 times.");
  await hide(page, false);
  await expect(count).toHaveText("Refreshed 2 times.");
});

test("a saved view stores the interval, a change marks it modified, applying it sets the interval again", async ({ page }) => {
  await openStyled(page, "/#/list-views");
  const select = page.getByLabel("Auto-refresh");
  await select.selectOption("60");
  await page.locator("summary", { hasText: "Saved views" }).click();
  await page.getByRole("button", { name: "Save current view" }).click();
  await page.getByLabel("View name").fill("Calm");
  await page.getByRole("button", { name: "Save current view" }).click();
  await select.selectOption("600");
  await expect(page.locator("[data-modified-changes]")).toContainText("auto-refresh");
  await page.locator("[data-view-apply]", { hasText: "Calm" }).click();
  await expect(select).toHaveValue("60");
  await expect(page.locator("[data-modified]")).toHaveCount(0);
});
