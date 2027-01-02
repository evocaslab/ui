// The whole-page examples by keyboard alone (no pointer): list, list with map, dashboard. The list-with-detail page is
// in full-pages.spec.ts, as is the axe check of every page in light and dark.
import { expect, test, type Page } from "@playwright/test";

import { tabTo } from "./a11yKeysPage";

const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

async function openFull(page: Page, slug: string, size: { width: number; height: number }): Promise<void> {
  await page.setViewportSize(size);
  await page.goto(`/#/full/${slug}`);
  await expect(page.locator(".ui-shell h1")).toBeVisible();
  await page.waitForLoadState("networkidle");
}

test("list page by keyboard: rows, search, filters", async ({ page }) => {
  await openFull(page, "list", DESKTOP);
  const list = page.locator(".ui-list").first();
  const rows = list.locator(".ui-list__row");
  await tabTo(page, list);
  await page.keyboard.press("j");
  await expect(rows.nth(0)).toBeFocused();
  await page.keyboard.press("j");
  await expect(rows.nth(1)).toBeFocused();
  await page.keyboard.press("k");
  await expect(rows.nth(0)).toBeFocused();

  await page.keyboard.press("/");
  const search = page.getByRole("searchbox");
  await expect(search).toBeFocused();
  await page.keyboard.type("Tea crates");
  await expect(rows).toHaveCount(4);

  const filters = page.getByTestId("filters-button");
  await tabTo(page, filters);
  await page.keyboard.press("Enter");
  // A `<details>` popover: its summary carries the button.
  const panel = page.locator(".ui-filters__pop > .ui-filters__panel");
  await expect(panel).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(filters).toBeFocused();
});

test("list page by keyboard on a phone: the tab bar", async ({ page }) => {
  await openFull(page, "list", PHONE);
  await tabTo(page, page.getByTestId("shell-tabbar").getByRole("link", { name: "Getting started" }));
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#\/getting-started$/);
});

test("list-and-map page by keyboard: choose a row, zoom, resize", async ({ page }) => {
  await openFull(page, "listmap", DESKTOP);
  const row = page.locator(".ui-listmap__row").first();
  await tabTo(page, row);
  await page.keyboard.press("Enter");
  await expect(row).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("listmap-status")).toContainText("Selected:");

  const separator = page.getByTestId("listmap-split").getByRole("separator");
  await tabTo(page, separator);
  const size = await separator.getAttribute("aria-valuenow");
  await page.keyboard.press("ArrowLeft");
  await expect(separator).not.toHaveAttribute("aria-valuenow", size ?? "");

  const markers = (): Promise<string> =>
    page.locator(".ui-map__point, .ui-map__group").evaluateAll((nodes) => nodes.map((node) => node.getAttribute("style") ?? "").join("|"));
  await tabTo(page, page.locator(".leaflet-control-zoom-in"));
  const before = await markers();
  await page.keyboard.press("Enter");
  await expect.poll(markers).not.toBe(before);
});

test("list-and-map page by keyboard on a phone: to the map and back", async ({ page }) => {
  await openFull(page, "listmap", PHONE);
  await tabTo(page, page.locator(".ui-listmap__row").first());
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Map", exact: true })).toBeFocused();
  await tabTo(page, page.getByRole("button", { name: "Back to the list" }));
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Sites", exact: true })).toBeFocused();
});

test("dashboard page by keyboard: chart points and links", async ({ page }) => {
  await openFull(page, "dashboard", DESKTOP);
  const week = page.getByRole("region", { name: "This week" });
  await tabTo(page, week.getByTestId("chart-area"));
  await page.keyboard.press("ArrowRight");
  await expect(week.getByTestId("chart-readout")).toContainText("Mon");

  await tabTo(page, page.getByRole("link", { name: "All orders" }));
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#\/full\/list$/);

  await openFull(page, "dashboard", DESKTOP);
  await tabTo(page, page.getByRole("link", { name: /order 1024/ }));
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#\/full\/list$/);
});
