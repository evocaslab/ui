// The same finish as the saved views menu for the other menus (B-270102-menus-and-toolbars-look-finished, step 3):
// filters, columns, density (in the "View" menu), the user menu and the palette, in light and dark, on a phone and a
// wide desktop. Each open panel passes axe (contrast included) and is pictured.
import { expect, test, type Locator, type Page } from "@playwright/test";

import { settledViolations } from "./axeRun";
import { fontPin, snapToWholePixel } from "./pin";
import { openStyled, switchToDark } from "./styled";

const WIDTHS = [1920, 360] as const;

/** On a phone the toolbar folds its extras behind "More". */
async function unfold(page: Page): Promise<void> {
  const more = page.locator("[data-toolbar-more]").first();
  if (await more.isVisible()) await more.click();
}

const PANELS: Record<string, (page: Page) => Promise<Locator>> = {
  view: async (page) => {
    await openStyled(page, "/#/full/list");
    await unfold(page);
    const menu = page.locator(".ui-toolbar__menu").first();
    await menu.locator(":scope > summary").click();
    await menu.locator("summary", { hasText: "Columns" }).click();
    return menu.locator(":scope > .ui-toolbar__menubody");
  },
  filters: async (page) => {
    await openStyled(page, "/#/list-toolbar-parts");
    await unfold(page);
    const filters = page.getByTestId("filters-pop").first();
    await filters.locator("summary").first().click();
    return filters.locator(".ui-filters__panel");
  },
  columns: async (page) => {
    await openStyled(page, "/#/list-toolbar-parts");
    await unfold(page);
    const columns = page.locator('.ui-toolbar [data-group="options"] details').first();
    await columns.locator("summary").click();
    return columns.locator(":scope > div");
  },
  user: async (page) => {
    await openStyled(page, "/#/user-menu");
    const user = page.locator(".ui-usermenu").first();
    await user.locator(".ui-usermenu__button").click();
    return user.locator(".ui-usermenu__panel");
  },
  palette: async (page) => {
    await openStyled(page, "/#/command-palette");
    await page.getByRole("button", { name: "Open palette" }).first().click();
    await expect(page.getByRole("combobox")).toBeFocused();
    return page.getByTestId("command-palette");
  },
};

for (const scheme of ["light", "dark"] as const) {
  for (const width of WIDTHS) {
    test.describe(`menus, ${scheme}, ${String(width)} px`, () => {
      test.use({ viewport: { width, height: 1000 }, colorScheme: scheme, locale: "en", timezoneId: "UTC" });

      for (const [name, open] of Object.entries(PANELS)) {
        test(`the ${name} panel passes axe and matches its picture`, async ({ page }) => {
          if (scheme === "dark") {
            await openStyled(page, "/#/list-views");
            await switchToDark(page);
          }
          const panel = await open(page);
          await expect(panel).toBeVisible();
          await page.mouse.move(0, 0);
          await snapToWholePixel(panel);
          await expect.soft(panel).toHaveScreenshot(`${name}-${scheme}-${String(width)}.png`, { animations: "disabled", caret: "hide", maxDiffPixelRatio: 0.01, stylePath: fontPin });
          expect(await settledViolations(page)).toEqual([]);
        });
      }
    });
  }
}
