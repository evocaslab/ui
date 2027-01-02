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

test("the dashboard page is one column on a phone and uses full width with a two-column chart at 1920 px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#/full/dashboard");
  const grid = page.locator(".ui-page__body > .ui-page__grid");
  await expect(grid).toBeVisible();

  const phoneColumns = await grid.evaluate((el) => getComputedStyle(el).gridTemplateColumns.trim().split(/\s+/).length);
  expect(phoneColumns).toBe(1);

  const firstStat = page.getByRole("group", { name: "Open orders" });
  const chartBlock = page.getByRole("region", { name: "This week" });
  const firstBox = await firstStat.boundingBox();
  const chartBox = await chartBlock.boundingBox();
  expect(firstBox).not.toBeNull();
  expect(chartBox).not.toBeNull();
  expect(firstBox?.y ?? 0).toBeLessThan(chartBox?.y ?? 0);

  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.waitForLoadState("networkidle");

  const wideMetrics = await page.evaluate(() => {
    const g = document.querySelector(".ui-page__body > .ui-page__grid");
    const main = document.querySelector(".ui-shell__main");
    if (!g || !main) return null;
    const cols = getComputedStyle(g).gridTemplateColumns.trim().split(/\s+/).length;
    const mainStyle = getComputedStyle(main);
    const available = main.clientWidth - parseFloat(mainStyle.paddingLeft) - parseFloat(mainStyle.paddingRight);
    return { cols, gridWidth: g.getBoundingClientRect().width, available };
  });
  expect(wideMetrics).not.toBeNull();
  expect(wideMetrics?.cols ?? 0).toBeGreaterThanOrEqual(4);
  expect(Math.abs((wideMetrics?.gridWidth ?? 0) - (wideMetrics?.available ?? 0))).toBeLessThanOrEqual(2);

  const spanBoxes = await page.evaluate(() => {
    const stat = document.querySelector(".ui-stat");
    const two = document.querySelector(".ui-page__block--two");
    if (!stat || !two) return null;
    return { statWidth: stat.getBoundingClientRect().width, twoWidth: two.getBoundingClientRect().width };
  });
  expect(spanBoxes).not.toBeNull();
  expect(spanBoxes?.twoWidth ?? 0).toBeGreaterThan((spanBoxes?.statWidth ?? 0) * 1.8);

  // Four columns: the six figures wrap, and none of them grows to the height of a chart.
  await page.setViewportSize({ width: 1440, height: 900 });
  const heights = await page.locator(".ui-stat").evaluateAll((cards) => cards.map((card) => card.getBoundingClientRect().height));
  expect(Math.max(...heights)).toBeLessThan(200);
});

test("the list-and-map page draws at most 400 markers at three zooms and keeps row and point in step", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#/full/listmap");
  const markers = page.locator(".ui-map__point, .ui-map__group");
  await expect(markers.first()).toBeVisible();

  const zoomIn = page.locator(".leaflet-control-zoom-in");
  const zoomOut = page.locator(".leaflet-control-zoom-out");
  // A zoom animation that is still running overrides a pan made during it. Leaflet marks it a frame after the click.
  const zoomSettled = async (): Promise<void> => {
    await page.waitForTimeout(100);
    await expect(page.locator(".leaflet-zoom-anim")).toHaveCount(0);
  };
  for (const action of ["initial", "in", "out"] as const) {
    if (action === "in") await zoomIn.click();
    if (action === "out") {
      await zoomOut.click();
      await zoomSettled();
      await zoomOut.click();
    }
    await zoomSettled();
    await expect(markers.first()).toBeVisible();
    const count = await markers.count();
    expect(count, `marker count (${action})`).toBeGreaterThan(0);
    expect(count, `marker count (${action})`).toBeLessThanOrEqual(400);
  }

  // Choosing a row marks its point (or the group that holds it).
  const firstRow = page.locator(".ui-listmap__row").first();
  await firstRow.click();
  await expect(firstRow).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".ui-map__point--selected, .ui-map__group--selected")).toHaveCount(1);
  await expect(page.getByTestId("listmap-status")).toContainText("Selected:");

  // Zoom in until a single point marker is visible, then click it and confirm its matching row is marked.
  for (let step = 0; step < 6; step += 1) {
    if ((await page.locator(".ui-map__point").count()) > 0) break;
    await zoomIn.click();
    await zoomSettled();
  }
  const singlePoint = page.locator(".ui-map__point").first();
  await expect(singlePoint).toBeVisible();
  const pointId = await singlePoint.getAttribute("data-point-id");
  await singlePoint.click();
  expect(pointId).not.toBeNull();
  await expect(page.locator(`[data-point-row="${pointId ?? ""}"]`)).toHaveAttribute("aria-pressed", "true");
});

test("UiListDetail: five items in a row take one Back, direct link and resize keep the item open, and one h1 shows", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#/full/listdetail");
  const list = page.getByTestId("order-list");
  for (const id of ["1001", "1002", "1003", "1004", "1005"]) {
    await list.getByRole("link", { name: new RegExp(`order ${id}`) }).click();
    await expect(page).toHaveURL(new RegExp(`#/full/listdetail/${id}$`));
  }
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.getByRole("region", { name: "Order details" }).getByRole("heading", { level: 2, name: /order 1005/ })).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/#\/full\/listdetail$/);

  // Phone width: open, return, open again; one Back returns to the list.
  await page.setViewportSize({ width: 390, height: 844 });
  for (const id of ["1001", "1002", "1003", "1004", "1005"]) {
    await list.getByRole("link", { name: new RegExp(`order ${id}`) }).click();
    await expect(page).toHaveURL(new RegExp(`#/full/listdetail/${id}$`));
    await expect(page.locator("h1:visible")).toHaveCount(1);
    if (id !== "1005") {
      await page.getByRole("button", { name: "Back to orders" }).click();
      await expect(page).toHaveURL(/#\/full\/listdetail$/);
      await expect(list.getByRole("link", { name: new RegExp(`order ${id}`) })).toBeFocused();
    }
  }
  await page.goBack();
  await expect(page).toHaveURL(/#\/full\/listdetail$/);

  // Direct link keeps the item open through resize and renders one visible h1 at both widths.
  await page.goto("/#/full/listdetail/1001");
  await expect(page.getByRole("region", { name: "Order details" })).toContainText("1001");
  await expect(page.locator("h1:visible")).toHaveCount(1);

  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page).toHaveURL(/#\/full\/listdetail\/1001$/);
  await expect(page.getByRole("region", { name: "Order details" })).toContainText("1001");
  await expect(page.locator("h1")).toHaveCount(1);

  // Missing item shows "not found" in the pane.
  await page.goto("/#/full/listdetail/9999");
  await expect(page.getByRole("region", { name: "Order details" })).toContainText("not found");
});

test("UiListDetail: Ctrl+click opens a row in a new tab, and keyboard navigation drives the detail pane", async ({ page, context }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#/full/listdetail");
  const list = page.getByTestId("order-list");
  const firstLink = list.getByRole("link", { name: /order 1001/ });
  const [popup] = await Promise.all([
    context.waitForEvent("page"),
    firstLink.click({ modifiers: ["Control"] }),
  ]);
  await popup.waitForLoadState();
  await expect(popup).toHaveURL(/#\/full\/listdetail\/1001$/);
  await popup.close();

  // Keyboard alone: Enter opens and moves focus to the heading, Escape returns to the row.
  const listRoot = list.locator(".ui-list");
  await listRoot.focus();
  await page.keyboard.press("j");
  // The list picks cards or a table by its own width, so find rows by their class, not by the table markup.
  const firstRow = list.locator(".ui-list__row").first();
  await expect(firstRow).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#\/full\/listdetail\/1001$/);
  const heading = page.getByRole("region", { name: "Order details" }).getByRole("heading", { level: 2, name: /order 1001/ });
  await expect(heading).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/#\/full\/listdetail$/);
  await expect(firstRow).toBeFocused();

  // With the pane open, j/k moves the row and the pane follows while focus stays in the list.
  await page.keyboard.press("Enter");
  await expect(heading).toBeFocused();
  await firstRow.focus();
  await page.keyboard.press("j");
  const secondRow = list.locator(".ui-list__row").nth(1);
  await expect(secondRow).toBeFocused();
  await expect(page).toHaveURL(/#\/full\/listdetail\/1002$/);
  await expect(secondRow).toBeFocused();
  const secondHeading = page.getByRole("region", { name: "Order details" }).getByRole("heading", { level: 2, name: /order 1002/ });
  await expect(secondHeading).toBeVisible();

  // Enter on the row the pane already follows moves focus to its heading.
  await page.keyboard.press("Enter");
  await expect(secondHeading).toBeFocused();
});
