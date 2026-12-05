// The user panel (B-261204-user-panel-v2) in a real browser: in the menu foot on desktop it opens upward and stays
// inside the viewport; in the bar on a phone it spans the width. jsdom has no layout, so the boxes are measured here.
import { expect, test, type Page } from "@playwright/test";

async function open(page: Page): Promise<void> {
  await page.goto("/#/app-shell");
  await expect(page.locator(".v-main")).toBeVisible();
  await page.waitForLoadState("networkidle");
}

test.describe("wide 1280", () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test("in the menu foot the panel opens upward and inside the viewport", async ({ page }) => {
    await open(page);
    await page.getByLabel("User block in the menu foot (desktop)").check();
    const button = page.locator(".shell-frame .ui-shell__rail-foot .ui-usermenu__button");
    await expect(button).toBeVisible();
    await button.click();
    const panel = page.locator(".shell-frame .ui-shell__rail-foot .ui-usermenu__panel");
    await expect(panel).toBeVisible();
    const box = await panel.boundingBox();
    const trigger = await button.boundingBox();
    expect(box).not.toBeNull();
    expect(trigger).not.toBeNull();
    if (box === null || trigger === null) return;
    expect(box.y + box.height).toBeLessThanOrEqual(trigger.y + 1);
    expect(box.y).toBeGreaterThanOrEqual(0);
  });
});

test.describe("phone 390", () => {
  test.use({ viewport: { width: 390, height: 800 } });

  test("the panel in the bar spans the width", async ({ page }) => {
    await open(page);
    await page.locator(".shell-frame .ui-shell__tools .ui-usermenu__button").click();
    const box = await page.locator(".shell-frame .ui-usermenu__panel").boundingBox();
    expect(box).not.toBeNull();
    if (box === null) return;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    expect(box.width).toBeGreaterThan(390 - 40);
  });
});
