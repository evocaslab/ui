// Forced colours (Windows contrast themes) in a real browser: backgrounds become Canvas and shadows go, so a selected
// tab, current page or checked segment drawn as a tint would look like the others. Each selected element here must
// paint the system `SelectedItem` colour, and an unselected sibling must not (tests/forcedColors.test.ts checks
// that every such rule has a forced-colors rule; this checks the browser applies it).
import { expect, test, type Page } from "@playwright/test";

import { openStyled } from "./styled";

interface Case {
  slug: string;
  selected: string;
  other: string;
  /** Puts the page into a state with a selected item (opens the calendar, picks a row), when loading it is not enough. */
  prepare?: (page: Page) => Promise<void>;
}

const CASES: readonly Case[] = [
  { slug: "tab-bar", selected: '.ui-tabbar__link[aria-current="page"]', other: ".ui-tabbar__link:not([aria-current])" },
  { slug: "tabs", selected: '.ui-tabs__tab[aria-selected="true"]', other: '.ui-tabs__tab[aria-selected="false"]' },
  { slug: "theme", selected: ".ui-choice__segment:has(input:checked)", other: ".ui-choice__segment:not(:has(input:checked))" },
  { slug: "nav", selected: '.ui-nav__link[aria-current="page"]', other: ".ui-nav__link:not([aria-current])" },
  { slug: "dashboard-parts", selected: '.ui-chips__chip[aria-pressed="true"]', other: '.ui-chips__chip[aria-pressed="false"]' },
  { slug: "date-color-fields", selected: '.ui-calendar__day[aria-selected="true"]', other: '.ui-calendar__day:not([aria-selected="true"])', prepare: openCalendar },
];

/** The computed colour of a system colour keyword on this page, from a probe that opts out of forced colours. */
async function systemColour(page: Page, keyword: "SelectedItem" | "CanvasText"): Promise<string> {
  return page.evaluate((name) => {
    const probe = document.createElement("div");
    probe.style.cssText = `forced-color-adjust: none; background: ${name}`;
    document.body.append(probe);
    const colour = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return colour;
  }, keyword);
}

const selectedItem = async (page: Page): Promise<string> => systemColour(page, "SelectedItem");

async function openCalendar(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Choose a date" }).first().click();
  await expect(page.locator(".ui-calendar__day").first()).toBeVisible();
}

test.describe("forced colours", () => {
  test.use({ forcedColors: "active" });

  for (const { slug, selected, other, prepare } of CASES) {
    test(`${slug}: the selected item paints SelectedItem, an unselected one does not`, async ({ page }) => {
      await openStyled(page, `/#/${slug}`);
      expect(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)).toBe(true);
      await prepare?.(page);
      const want = await selectedItem(page);
      await expect(page.locator(selected).first()).toHaveCSS("background-color", want);
      const otherBg = await page.locator(other).first().evaluate((el) => getComputedStyle(el).backgroundColor);
      expect(otherBg).not.toBe(want);
    });
  }

  test("chart-frame: the fit toggle paints SelectedItem once pressed, not before", async ({ page }) => {
    // The frame has one toggle button, so its own unpressed state is the unselected sibling.
    await openStyled(page, "/#/chart-frame");
    const fit = page.getByTestId("chart-fit").first();
    await expect(fit).toHaveAttribute("aria-pressed", "false");
    const want = await selectedItem(page);
    expect(await fit.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe(want);
    await fit.click();
    await expect(fit).toHaveAttribute("aria-pressed", "true");
    await expect(fit).toHaveCSS("background-color", want);
  });

  test("calendar: today has a CanvasText border, another day does not", async ({ page }) => {
    // Today inside the demo's month (the field's value is 28 Sep 2026), so the grid shows it.
    await page.clock.setFixedTime(new Date("2026-09-15T10:00:00Z"));
    await openStyled(page, "/#/date-color-fields");
    await openCalendar(page);
    const want = await systemColour(page, "CanvasText");
    await expect(page.locator('.ui-calendar__day[aria-current="date"]')).toHaveCSS("border-top-color", want);
    const otherBorder = await page.locator('.ui-calendar__day:not([aria-current]):not([aria-selected="true"])').first().evaluate((el) => getComputedStyle(el).borderTopColor);
    expect(otherBorder).not.toBe(want);
  });

  test("data table: a selected row draws an outline, an unselected one does not", async ({ page }) => {
    await openStyled(page, "/#/list-helpers");
    await page.locator(".ui-datatable tbody input[type=checkbox]").first().check();
    const row = page.locator(".ui-datatable__row--selected").first();
    await expect(row).toHaveCSS("outline-style", "solid");
    const otherOutline = await page.locator(".ui-datatable tbody tr:not(.ui-datatable__row--selected)").first().evaluate((el) => getComputedStyle(el).outlineStyle);
    expect(otherOutline).toBe("none");
  });
});
