// The same finish as the saved views menu for the other menus (B-270102-menus-and-toolbars-look-finished, step 3):
// filters, columns, density (in the "View" menu), the user menu and the palette, in light and dark, on a phone and a
// wide desktop. Each open panel passes axe (contrast included) and is pictured.
import { expect, test, type Locator, type Page } from "@playwright/test";

import { settledViolations } from "./axeRun";
import { fontPin, snapToWholePixel } from "./pin";
import { openStyled, switchToDark } from "./styled";

const WIDTHS = [1920, 360] as const;

/** The full list screen is its own shell, without the docs page's `.v-main`. */
async function openList(page: Page): Promise<void> {
  await page.goto("/#/full/list");
  await expect(page.locator(".ui-shell h1")).toBeVisible();
}

/** On a phone the toolbar folds its extras behind "More". */
async function unfold(page: Page): Promise<void> {
  const more = page.locator("[data-toolbar-more]").first();
  if (await more.isVisible()) await more.click();
}

const PANELS: Record<string, (page: Page) => Promise<Locator>> = {
  view: async (page) => {
    await openList(page);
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

/** Focus `trigger`, open it with Enter, Tab into `panel`, and Escape back to the trigger. */
async function byKeyboard(page: Page, trigger: Locator, panel: Locator): Promise<void> {
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(panel).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(panel.locator(":focus")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(trigger).toBeFocused();
}

/** The distinct heights of the controls a person sees in the toolbar's own row, panels left out. */
const rowHeights = (page: Page): Promise<number[]> =>
  page.locator(".ui-list__toolbar").first().evaluate((bar) => {
    const controls = [...bar.querySelectorAll<HTMLElement>("button, summary, select, input")].filter((element) => element.offsetParent !== null && element.closest("details > :not(summary)") === null);
    return [...new Set(controls.map((element) => Math.round(element.getBoundingClientRect().height)))];
  });

for (const width of WIDTHS) {
  test.describe(`menus by keyboard and in one row, ${String(width)} px`, () => {
    test.use({ viewport: { width, height: 1000 } });

    test("filters and columns open, take the Tab and close with Escape", async ({ page }) => {
      await openStyled(page, "/#/list-toolbar-parts");
      await unfold(page);
      const filters = page.getByTestId("filters-pop").first();
      await byKeyboard(page, filters.locator("summary").first(), filters.locator(".ui-filters__panel"));
      // On a phone the column chooser is inside the View menu (the next test).
      if (width > 360) {
        const columns = page.locator('.ui-toolbar [data-group="options"] details').first();
        await byKeyboard(page, columns.locator("summary"), columns.locator(":scope > div"));
      }
      expect(await settledViolations(page)).toEqual([]);
    });

    test("in the View menu, Escape closes the columns first and the menu next, and density toggles", async ({ page }) => {
      await openList(page);
      await unfold(page);
      const menu = page.locator(".ui-toolbar__menu").first();
      const body = menu.locator(":scope > .ui-toolbar__menubody");
      const view = menu.locator(":scope > summary");
      await view.focus();
      await page.keyboard.press("Enter");
      const density = body.locator('[data-group="options"] > button');
      const before = await density.textContent();
      await density.focus();
      await page.keyboard.press("Space");
      await expect(density).not.toHaveText(before ?? "");
      const columns = body.locator('[data-group="options"] > details');
      await byKeyboard(page, columns.locator("summary"), columns.locator(":scope > div"));
      await expect(body).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(body).toBeHidden();
      await expect(view).toBeFocused();
    });

    test("the user menu and the palette open and close by keyboard", async ({ page }) => {
      await openStyled(page, "/#/user-menu");
      const user = page.locator(".ui-usermenu").first();
      await byKeyboard(page, user.locator(".ui-usermenu__button"), user.locator(".ui-usermenu__panel"));
      await openStyled(page, "/#/command-palette");
      const open = page.getByRole("button", { name: "Open palette" }).first();
      await open.focus();
      await page.keyboard.press("Enter");
      await expect(page.getByRole("combobox")).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(page.getByTestId("command-palette")).toBeHidden();
      await expect(open).toBeFocused();
    });

    test("toolbar controls in one row share one height, and so do the View menu's rows", async ({ page }) => {
      await openStyled(page, "/#/list-toolbar-parts");
      await unfold(page);
      expect(await rowHeights(page)).toEqual([40]);
      await openList(page);
      await unfold(page);
      expect(await rowHeights(page)).toEqual([40]);
      const menu = page.locator(".ui-toolbar__menu").first();
      await menu.locator(":scope > summary").click();
      const inMenu = await menu.locator(":scope > .ui-toolbar__menubody").locator("button:visible, summary:visible, select:visible").evaluateAll((found) => [...new Set(found.map((element) => Math.round(element.getBoundingClientRect().height)))]);
      expect(inMenu).toEqual([44]);
    });
  });
}

for (const scheme of ["light", "dark"] as const) {
  for (const width of WIDTHS) {
    test.describe(`menus, ${scheme}, ${String(width)} px`, () => {
      // Tall enough that no panel reaches past the window: a shot beyond it paints page content over the panel.
      test.use({ viewport: { width, height: 1800 }, colorScheme: scheme, locale: "en", timezoneId: "UTC" });

      for (const [name, open] of Object.entries(PANELS)) {
        // On a phone the column chooser is inside the View menu, whose picture shows it.
        if (name === "columns" && width === 360) continue;
        test(`the ${name} panel passes axe and matches its picture`, async ({ page }) => {
          // The full list screen follows the system's scheme; a docs page is switched by its header.
          if (scheme === "dark" && name !== "view") {
            await openStyled(page, "/#/list-views");
            await switchToDark(page);
          }
          const panel = await open(page);
          await expect(panel).toBeVisible();
          // The docs page's example card is its own stacking context: the code after it would paint over the panel.
          await page.addStyleTag({ content: ".example-frame { z-index: 2 !important; }" });
          await page.mouse.move(0, 0);
          await snapToWholePixel(panel);
          await expect.soft(panel).toHaveScreenshot(`${name}-${scheme}-${String(width)}.png`, { animations: "disabled", caret: "hide", maxDiffPixelRatio: 0.01, stylePath: fontPin });
          expect(await settledViolations(page)).toEqual([]);
        });
      }
    });
  }
}
