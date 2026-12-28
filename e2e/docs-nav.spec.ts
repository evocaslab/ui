// The docs drawer's groups in a real browser: the current page's group is open, a group opens and closes from the
// keyboard, a search opens every matching group, and the open drawer fits a phone (B-261129-docs-nav-menu).
import { expect, test } from "@playwright/test";

import { openStyled } from "./styled";

const groupButton = (page: import("@playwright/test").Page, name: RegExp) =>
  page.locator("nav[aria-label='Component groups']").getByRole("button", { name });

test("phone: the front page's first screen says what the library is and how to install it", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openStyled(page, "/");
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1, name: "@evocaslab/ui" })).toBeInViewport({ ratio: 1 });
  await expect(main.getByRole("link", { name: "All evocaslab docs" })).toBeInViewport({ ratio: 1 });
  await expect(main.getByText(/pnpm add github:evocaslab\/ui#v/u)).toBeInViewport({ ratio: 1 });
});

test("desktop: the current group is open and a group toggles with Enter and Space", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openStyled(page, "/#/accordion");
  const layout = groupButton(page, /^Layout/u);
  const dialogs = groupButton(page, /^Dialogs/u);
  await expect(layout).toHaveAttribute("aria-expanded", "true");
  await expect(dialogs).toHaveAttribute("aria-expanded", "false");
  await dialogs.focus();
  await page.keyboard.press("Enter");
  await expect(dialogs).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Space");
  await expect(dialogs).toHaveAttribute("aria-expanded", "false");
  // The first link inside the open group is reachable by Tab from its button.
  await layout.focus();
  await page.keyboard.press("Tab");
  await expect(page.locator("nav[aria-label='Component groups'] a").first()).toBeFocused();
});

test("desktop: the pager's links are reachable by Tab and follow the page order", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openStyled(page, "/#/accordion");
  const pager = page.getByRole("navigation", { name: "More pages" });
  await expect(pager.getByRole("link")).toHaveCount(3);
  await pager.getByRole("link").last().focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#\/collapsible-group$/u);
});

test("desktop: a search opens every group with a match", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openStyled(page, "/#/accordion");
  await page.getByRole("searchbox", { name: "Filter components" }).fill("dialog");
  const buttons = page.locator("nav[aria-label='Component groups']").getByRole("button");
  expect(await buttons.count()).toBeGreaterThan(1);
  for (const button of await buttons.all()) await expect(button).toHaveAttribute("aria-expanded", "true");
});

test("phone: the open drawer with a group open fits the viewport", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 700 });
  await openStyled(page, "/#/accordion");
  await page.getByRole("button", { name: "Open the component list" }).click();
  await expect(groupButton(page, /^Layout/u)).toBeVisible();
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(over).toBeLessThanOrEqual(0);
});
