// A saved view is pinned and opened from the menu and from the "go to" palette, on the live UiPageList inside
// UiAppShell (demo/examples/PinnedListExample.vue); at 390 px and 1920 px nothing scrolls sideways.
import { expect, test, type Locator, type Page } from "@playwright/test";

import { example } from "./a11yKeysPage";
import { fontPin, snapToWholePixel } from "./pin";
import { openStyled } from "./styled";

async function open(page: Page, width: number): Promise<Locator> {
  await page.setViewportSize({ width, height: 900 });
  await openStyled(page, "/#/pins");
  const demo = example(page, "PinnedListExample");
  await expect(demo.locator(".ui-page__title")).toHaveText("Jobs");
  return demo;
}

/** Filter to done jobs, save that as the view "Done" and pin it. */
async function pinDoneView(demo: Locator): Promise<void> {
  await demo.page().goto("/#/pins?job.f.status=done");
  const more = demo.locator("[data-toolbar-more]");
  if (await more.isVisible()) await more.click();
  // The compact toolbar keeps saved views inside its one "View" menu.
  await demo.locator('[data-group="views"] > details > summary').click();
  await demo.locator(".ui-views > summary").click();
  await demo.getByRole("button", { name: "Save current view" }).click();
  await demo.getByRole("textbox", { name: "View name" }).fill("Done");
  await demo.getByRole("checkbox", { name: "Pin this view" }).check();
  await demo.getByRole("button", { name: "Save view and pin" }).click();
  await expect(demo.getByRole("navigation", { name: "Pinned pages", includeHidden: true })).toHaveCount(1);
}

const sideways = (page: Page): Promise<number> => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const opened = /job\.ov=Done/u;

test("1920 px: a pinned view opens from the menu and from the palette", async ({ page }) => {
  const demo = await open(page, 1920);
  await expect(demo.locator(".ui-pins")).toHaveCount(0);
  // 64 jobs, ten a page: the pager is there and moves on.
  const current = demo.locator(".ui-pager__num[aria-current=page]");
  await expect(current).toHaveText("1");
  await demo.locator(".ui-pager__num", { hasText: /^2$/u }).click();
  await expect(current).toHaveText("2");
  await expect(demo.locator("tbody tr").first()).toContainText("site 2");
  await pinDoneView(demo);
  const pin = demo.getByRole("navigation", { name: "Pinned pages" }).getByRole("link", { name: "Done" });
  await expect(pin).toBeVisible();

  await page.goto("/#/pins");
  await pin.click();
  await expect(page).toHaveURL(opened);
  await expect(page).toHaveURL(/job\.f\.status=done/u);
  await expect(pin).toHaveAttribute("aria-current", "page");

  await page.goto("/#/pins");
  await expect(page).not.toHaveURL(opened);
  await demo.locator("[data-testid=shell-search]").click();
  await page.getByRole("option", { name: /^Done/u }).click();
  await expect(page).toHaveURL(opened);
  await expect(page).toHaveURL(/job\.f\.status=done/u);

  expect(await sideways(page)).toBeLessThanOrEqual(0);
  // A fresh load of the opened view: every menu closed.
  await page.reload();
  await expect(pin).toHaveAttribute("aria-current", "page");
  const frame = demo.locator(".shell-frame");
  await snapToWholePixel(frame);
  await expect(frame).toHaveScreenshot("pinned-list-desktop.png", { maxDiffPixelRatio: 0.01, stylePath: fontPin });

  // The open saved views menu: one row per view, the form's gaps, one left edge.
  await demo.locator('[data-group="views"] > details > summary').click();
  await demo.locator(".ui-views > summary").click();
  const menu = demo.locator(".ui-toolbar__menubody");
  await snapToWholePixel(menu);
  await expect(menu).toHaveScreenshot("pinned-list-menu.png", { maxDiffPixelRatio: 0.01, stylePath: fontPin });
});

test("390 px: the pinned view is in the drawer, and nothing scrolls sideways", async ({ page }) => {
  const demo = await open(page, 390);
  await pinDoneView(demo);
  // A fresh load of the filtered list: menus closed, the toolbar folded to search, Filters and More.
  await page.reload();
  await expect(demo.locator("[data-toolbar-more]")).toHaveAttribute("aria-expanded", "false");
  const frame = demo.locator(".shell-frame");
  // The page's pin button shares the title's row: no row of its own above the toolbar.
  const title = await demo.locator(".ui-page__title").boundingBox();
  const pinButton = await demo.locator(".ui-page__actions .ui-pin-toggle").boundingBox();
  expect(pinButton?.y).toBeLessThan((title?.y ?? 0) + (title?.height ?? 0));
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  expect(await frame.evaluate((box) => box.scrollWidth - box.clientWidth)).toBeLessThanOrEqual(0);
  await snapToWholePixel(frame);
  await expect(frame).toHaveScreenshot("pinned-list-phone.png", { maxDiffPixelRatio: 0.01, stylePath: fontPin });

  await page.goto("/#/pins");
  await demo.locator("[data-testid=shell-menu-open]").click();
  await demo.getByRole("navigation", { name: "Pinned pages" }).getByRole("link", { name: "Done" }).click();
  await expect(page).toHaveURL(opened);
  await expect(demo.locator("[data-testid=shell-menu-open]")).toHaveAttribute("aria-expanded", "false");
});
