// The list engine's phone layout in a real browser (B-261124 step 4, B-270102 rows default): at 360 px the table
// shows as hairline rows, the toolbar folds to search, Filters and More, the filters open as a bottom sheet, and
// nothing scrolls sideways; at 1280 px the table and the full toolbar stay. jsdom has no layout, so the boxes are
// measured here.
import { expect, test, type Page } from "@playwright/test";

async function open(page: Page, width: number): Promise<void> {
  await page.setViewportSize({ width, height: 800 });
  await page.goto("/#/list-views");
  await expect(page.locator(".ui-list").first()).toBeVisible();
  await page.waitForLoadState("networkidle");
}

const sideways = (page: Page): Promise<number> => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test("360 px: hairline rows, a folded toolbar, a bottom sheet for the filters, no horizontal scroll", async ({ page }) => {
  await open(page, 360);
  const list = page.locator(".ui-list").first();
  await expect(list).toHaveAttribute("data-layout", "rows");
  await expect(list.locator("table")).toHaveCount(0);
  await expect(list.locator("li.ui-list__line").first()).toBeVisible();

  const toolbar = page.locator(".ui-toolbar").first();
  await expect(toolbar.locator("input[type=search]")).toBeVisible();
  await expect(toolbar.getByTestId("filters-button")).toBeVisible();
  const more = toolbar.locator("[data-toolbar-more]");
  await expect(more).toBeVisible();
  await expect(toolbar.locator("[data-copy-link]")).toBeHidden();
  await expect(toolbar.locator("[data-search-in]")).toBeHidden();
  await more.click();
  await expect(more).toHaveAttribute("aria-expanded", "true");
  await expect(toolbar.locator("[data-copy-link]")).toBeVisible();
  await more.click();
  expect(await sideways(page)).toBeLessThanOrEqual(0);

  await toolbar.getByTestId("filters-button").click();
  const sheet = toolbar.locator(".ui-filters__pop > .ui-filters__panel");
  await expect(sheet).toBeVisible();
  const box = await sheet.boundingBox();
  expect(box).not.toBeNull();
  if (box !== null) {
    expect(Math.round(box.x)).toBe(0);
    expect(Math.round(box.width)).toBe(360);
    expect(Math.round(box.y + box.height)).toBe(800);
  }
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(toolbar.getByTestId("filters-button")).toBeFocused();
});

test("1280 px: the table and the full toolbar, the filters as a popover", async ({ page }) => {
  await open(page, 1280);
  const list = page.locator(".ui-list").first();
  await expect(list).toHaveAttribute("data-layout", "table");
  await expect(list.locator("table")).toBeVisible();
  const toolbar = page.locator(".ui-toolbar").first();
  await expect(toolbar.locator("[data-toolbar-more]")).toBeHidden();
  await expect(toolbar.locator("[data-copy-link]")).toBeVisible();
  await toolbar.getByTestId("filters-button").click();
  const panel = toolbar.locator(".ui-filters__pop > .ui-filters__panel");
  await expect(panel).toBeVisible();
  await expect(panel).toHaveCSS("position", "absolute");
  await expect(toolbar.getByTestId("filters-close")).toBeHidden();
  expect(await sideways(page)).toBeLessThanOrEqual(0);
});

test("1280 px: j moves the focus to a row, Enter opens it, ? shows the shortcut list", async ({ page }) => {
  await open(page, 1280);
  const list = page.locator(".ui-list").first();
  await list.focus();
  await page.keyboard.press("j");
  await expect(list.locator('tr.ui-list__row[data-focused="true"]')).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Opened Task 1")).toBeVisible();
  await page.keyboard.press("?");
  const dialog = page.getByRole("dialog", { name: "Keyboard shortcuts" });
  await expect(dialog).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(list.locator('tr.ui-list__row[data-focused="true"]')).toBeFocused();
});
