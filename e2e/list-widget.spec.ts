// UiListWidget with a list, in a real browser: on a phone and a wide screen, in both themes, it fits its box and has no
// axe finding (contrast too); its height stays when the rows arrive; and its link opens the full page (demo/full/List.vue,
// the same definition) with the same filter and total. jsdom has no layout, so the boxes are measured here.
import { expect, test, type Page } from "@playwright/test";

import { settledViolations } from "./axeRun";
import { fontPin, snapToWholePixel } from "./pin";
import { openStyled, switchToDark } from "./styled";

const widget = (page: Page, title: string) => page.locator(".ui-list-widget").filter({ has: page.getByRole("heading", { name: title, exact: true }) });

for (const width of [375, 1280]) {
  for (const theme of ["light", "dark"] as const) {
    test(`${String(width)} px, ${theme}: every widget fits, in each state`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await openStyled(page, "/#/list-widget");
      if (theme === "dark") await switchToDark(page);
      await expect(widget(page, "Orders to look at").locator("li")).toHaveCount(5);
      await page.getByRole("button", { name: "Refresh, and the server fails" }).click();
      await expect(widget(page, "Orders to look at").getByText(/^Not updated since/u)).toBeVisible();

      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      const outside = await page.locator(".ui-list-widget").evaluateAll((boxes) =>
        boxes.flatMap((box) => {
          const edge = box.getBoundingClientRect();
          return [...box.querySelectorAll("*:not(.ui-list__sr, .ui-sr)")].filter((part) => {
            const at = part.getBoundingClientRect();
            return at.width > 1 && (at.left < edge.left - 1 || at.right > edge.right + 1);
          }).map((part) => part.className);
        }),
      );
      expect(outside).toEqual([]);
      expect(await settledViolations(page)).toEqual([]);
    });
  }
}

test("the widget keeps its height when the rows arrive", async ({ page }) => {
  await page.clock.install();
  await openStyled(page, "/#/list-widget");
  const box = widget(page, "Orders to look at");
  await expect(box.locator("li")).toHaveCount(5);
  const before = await box.boundingBox();
  await page.clock.pauseAt(new Date(Date.now() + 60_000));
  await page.getByRole("combobox", { name: "Status", exact: true }).selectOption("sent");
  await expect(box.locator("[aria-busy=true]").first()).toBeVisible();
  const during = await box.boundingBox();
  expect(Math.abs((during?.height ?? 0) - (before?.height ?? 0))).toBeLessThanOrEqual(1);
});

test("Retry of the broken widget asks again and shows the rows", async ({ page }) => {
  await openStyled(page, "/#/list-widget");
  const box = widget(page, "Broken source");
  await box.getByRole("alert").getByRole("button").click();
  await expect(box.locator("li")).toHaveCount(5);
  await expect(box.getByRole("alert")).toHaveCount(0);
});

test("the link opens the full page with the same filter, sort and total", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openStyled(page, "/#/list-widget");
  const box = widget(page, "Orders to look at");
  await page.getByRole("combobox", { name: "Status", exact: true }).selectOption("packing");
  await expect(box.getByText("Filtered by Status: packing")).toBeVisible();
  await expect(box.locator("li")).toHaveCount(5);
  const first = await box.locator("li .ui-list-widget__name").first().textContent();
  await expect(page).toHaveURL(/#\/list-widget$/u);

  await box.getByRole("link", { name: "View all 8, Orders to look at" }).click();
  await expect(page).toHaveURL(/#\/full\/list\?.*f\.status=packing/u);
  await expect(page.locator(".ui-pager__rows")).toContainText("8");
  const rows = page.locator(".ui-list__row");
  await expect(rows).toHaveCount(8);
  await expect(rows.first()).toContainText(first ?? "?");
  await expect(rows.filter({ hasText: "packing" })).toHaveCount(8);
});

test("a UiStatCard of the list shows the total of the page it opens", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openStyled(page, "/#/list-widget");
  const cards = page.locator("[data-count-cards]");
  await expect(cards.locator("a.ui-stat")).toHaveCount(3);
  await page.mouse.move(0, 0);
  await snapToWholePixel(cards);
  await expect.soft(cards).toHaveScreenshot("list-count-cards.png", { animations: "disabled", maxDiffPixelRatio: 0.01, stylePath: fontPin });

  const card = cards.getByRole("link", { name: /^New orders/u });
  const figure = (await card.locator(".ui-stat__value").textContent()) ?? "?";
  await card.click();
  await expect(page).toHaveURL(/#\/full\/list\?.*f\.status=new/u);
  await expect(page.locator(".ui-list__row")).toHaveCount(Number(figure));
});
