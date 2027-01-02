// The editable demo dashboard in a real browser: edit, save, reload, reset by mouse and by keyboard; widths and axe.
import { expect, test, type Locator, type Page } from "@playwright/test";

import { settledViolations } from "./axeRun";
import { openStyled } from "./styled";

const board = (page: Page): Locator => page.locator(".ui-dashboard").filter({ has: page.getByRole("list", { name: "My shop" }) });
const order = (page: Page): Promise<(string | null)[]> => board(page).locator("li[data-widget]").evaluateAll((items) => items.map((item) => item.getAttribute("data-widget")));

const DEFAULT = ["orders", "returns", "delivery", "team"];

test("the dashboard is edited, saved, reopened and reset by mouse", async ({ page }) => {
  await openStyled(page, "/#/dashboard");
  const own = board(page);
  await own.getByRole("button", { name: "Edit dashboard" }).click();
  await own.getByRole("button", { name: "Move Returns earlier" }).click();
  await own.getByRole("button", { name: "Hide Team" }).click();
  await own.getByRole("button", { name: "Save" }).click();
  expect(await order(page)).toEqual(["returns", "orders", "delivery"]);

  await page.reload();
  await expect.poll(() => order(page)).toEqual(["returns", "orders", "delivery"]);

  await own.getByRole("button", { name: "Edit dashboard" }).click();
  await own.getByRole("button", { name: "Reset to default" }).click();
  await own.getByRole("button", { name: "Save" }).click();
  expect(await order(page)).toEqual(DEFAULT);
});

test("the dashboard is edited, saved and reset by keyboard alone", async ({ page }) => {
  await openStyled(page, "/#/dashboard");
  const own = board(page);
  const press = async (name: string): Promise<void> => {
    await own.getByRole("button", { name }).focus();
    await page.keyboard.press("Enter");
  };
  await press("Edit dashboard");
  await expect(own.getByRole("button", { name: "Save" })).toBeFocused();
  await press("Move Returns earlier");
  await expect(own.getByRole("button", { name: "Move Returns earlier" })).toBeFocused();
  await own.getByRole("group", { name: "Size of Delivery" }).getByRole("radio", { name: "Large" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(own.getByRole("radio", { name: "Full width" }).and(own.locator(":checked"))).toHaveCount(1);
  await press("Add Ideas");
  await press("Save");
  await expect(own.getByRole("button", { name: "Edit dashboard" })).toBeFocused();
  expect(await order(page)).toEqual(["returns", "orders", "delivery", "team", "ideas"]);

  await page.reload();
  await expect.poll(() => order(page)).toEqual(["returns", "orders", "delivery", "team", "ideas"]);
  await press("Edit dashboard");
  await press("Reset to default");
  await press("Save");
  expect(await order(page)).toEqual(DEFAULT);
});

test("a dashboard is saved under a new name, switched, reopened and removed from the menu", async ({ page }) => {
  await openStyled(page, "/#/dashboard");
  const own = board(page);
  const menu = own.locator("details");
  await menu.locator("summary").click();
  await menu.getByRole("button", { name: "Save as" }).click();
  await menu.getByRole("textbox", { name: "Dashboard name" }).fill("Morning");
  await menu.getByRole("button", { name: "Save dashboard" }).click();
  await own.getByRole("button", { name: "Edit dashboard" }).click();
  await own.getByRole("button", { name: "Hide Team" }).click();
  await own.getByRole("button", { name: "Save", exact: true }).click();

  await menu.locator("summary").click();
  await menu.getByRole("button", { name: "Standard dashboard", exact: true }).click();
  expect(await order(page)).toEqual(DEFAULT);

  // The address names the open dashboard, so a reload keeps the standard one.
  await page.reload();
  await expect.poll(() => order(page)).toEqual(DEFAULT);
  // Morning is the default (the first one saved), so the plain address opens it.
  await page.goto("/#/dashboard");
  await page.reload();
  await expect.poll(() => order(page)).toEqual(["orders", "returns", "delivery"]);
  await menu.locator("summary").click();
  expect(await settledViolations(page)).toEqual([]);
  await menu.getByRole("button", { name: "Remove dashboard Morning" }).click();
  await menu.getByRole("button", { name: "Remove", exact: true }).click();
  await expect.poll(() => order(page)).toEqual(DEFAULT);
});

test("one period drives the widgets and stays in the address", async ({ page }) => {
  await openStyled(page, "/#/dashboard");
  const own = board(page);
  const period = own.getByRole("combobox", { name: "Period" });
  await period.selectOption("last-7d");
  await own.getByRole("checkbox", { name: "Compare with the previous period" }).check();
  await expect(page).toHaveURL(/d\.period=last-7d&d\.cmp=prev/u);
  await expect(own.locator('li[data-widget="orders"]')).toContainText("against");

  await page.reload();
  await expect(period).toHaveValue("last-7d");
  await expect(own.locator('li[data-widget="returns"]')).toContainText("against");

  await page.goto("/#/dashboard?d=Gone");
  await expect(own.getByText("No saved dashboard is named Gone.")).toBeVisible();
});

for (const scheme of ["light", "dark"] as const) {
  test(`reading and editing fit 390 and 1920 px and pass axe, ${scheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    for (const width of [390, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await openStyled(page, "/#/dashboard");
      const own = board(page);
      for (const editing of [false, true]) {
        if (editing) await own.getByRole("button", { name: "Edit dashboard" }).click();
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
        // Every row fills the dashboard: each widget that ends a row reaches its right edge.
        const gap = await own.getByRole("list", { name: "My shop" }).evaluate((list) => {
          const right = list.getBoundingClientRect().right;
          const boxes = [...list.children].map((child) => child.getBoundingClientRect());
          return Math.max(...boxes.filter((box, i) => boxes[i + 1]?.top !== box.top).map((box) => right - box.right));
        });
        expect(gap).toBeLessThanOrEqual(1);
        expect(await settledViolations(page)).toEqual([]);
      }
      // The next width opens the same address, which does not reload the page: leave edit mode.
      await own.getByRole("button", { name: "Cancel" }).click();
    }
  });
}

test("a saved view is added to a dashboard from the views menu, by keyboard alone", async ({ page }) => {
  await openStyled(page, "/#/dashboard");
  const listPage = page.getByTestId("views-list");
  await listPage.getByRole("searchbox", { name: "Search orders" }).fill("lamps");
  const menu = listPage.locator("details");
  await menu.locator("summary").press("Enter");
  await menu.locator("[data-save-open]").press("Enter");
  await menu.locator("[data-view-name]").fill("Lamps");
  await page.keyboard.press("Enter");
  await menu.locator('[data-view-entry="Lamps"] [data-view-apply]').press("Enter");
  await menu.locator('[data-dashboard-add="rows"]').press("Enter");
  await page.getByRole("button", { name: "Order desk", exact: true }).press("Enter");
  const desk = page.getByRole("list", { name: "Order desk" });
  await expect(desk.getByRole("region", { name: "Orders: Lamps" })).toContainText("Desk lamps");
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    expect(await settledViolations(page)).toEqual([]);
  }
});
