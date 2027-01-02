// The saved views menu looks finished without app CSS (B-270102-menus-and-toolbars-look-finished): names and actions line
// up in columns, the current view is marked, at most one button looks primary, and axe (contrast included) passes; in
// light and dark, on a phone and a desktop, in English and Ukrainian.
import { expect, test, type Locator, type Page } from "@playwright/test";

import { DEFAULT_LIST_TEXT } from "../src/lists/listText";
import { LIST_TEXT_UK } from "../src/lists/listTextUk";
import { settledViolations } from "./axeRun";
import { fontPin, snapToWholePixel } from "./pin";
import { openStyled, switchToDark } from "./styled";

const WIDTHS = [1280, 360] as const;

/** The demo's own filter and another user's view, plus two saved here, the first of them applied. */
async function openMenu(page: Page): Promise<Locator> {
  const more = page.locator("[data-toolbar-more]").first();
  if (await more.isVisible()) await more.click();
  const menu = page.locator("details.ui-views").first();
  await menu.locator("summary").click();
  for (const name of ["Morning check", "Everything that still waits for an answer"]) {
    await menu.locator("[data-save-open]").click();
    await menu.locator("[data-view-name]").fill(name);
    await page.keyboard.press("Enter");
    await expect(menu.locator("[data-save-open]")).toBeFocused();
  }
  await menu.getByRole("button", { name: "Morning check", exact: true }).click();
  await expect(menu.locator('[aria-current="true"]')).toHaveText("Morning check");
  return menu;
}

/** The distinct left edges of each kind of control over all rows. */
const columns = (menu: Locator): Promise<Record<string, number[]>> =>
  menu.evaluate((root) => {
    const edges = (selector: string): number[] => [...new Set([...root.querySelectorAll(selector)].map((element) => Math.round(element.getBoundingClientRect().left)))];
    return { name: edges("[data-view-apply]"), star: edges("[data-view-default]"), remove: edges(".ui-views__remove") };
  });

/** Put the Ukrainian texts in place of the English ones: the demo itself is English only. */
async function toUkrainian(menu: Locator): Promise<void> {
  const words = Object.entries(DEFAULT_LIST_TEXT).map(([key, english]): [string, string] => [english, LIST_TEXT_UK[key as keyof typeof LIST_TEXT_UK]]); // reason: both sets have the same keys
  await menu.evaluate((root, pairs) => {
    const uk = new Map(pairs);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const found = uk.get(walker.currentNode.textContent?.trim() ?? "");
      if (found !== undefined) walker.currentNode.textContent = found;
    }
    const field = root.querySelector<HTMLInputElement>("[data-view-name]");
    if (field) field.placeholder = uk.get(field.placeholder) ?? field.placeholder;
  }, words);
}

const sideways = (menu: Locator): Promise<number> => menu.evaluate((root) => Math.max(...[root, ...root.querySelectorAll("div, li, form, button, label")].map((box) => box.scrollWidth - box.clientWidth)));

async function shoot(menu: Locator, name: string): Promise<void> {
  const panel = menu.locator(":scope > div");
  await snapToWholePixel(panel);
  await expect(panel).toHaveScreenshot(`${name}.png`, { animations: "disabled", caret: "hide", maxDiffPixelRatio: 0.01, stylePath: fontPin });
}

for (const scheme of ["light", "dark"] as const) {
  for (const width of WIDTHS) {
    test.describe(`saved views menu, ${scheme}, ${String(width)} px`, () => {
      test.use({ viewport: { width, height: 1000 }, colorScheme: scheme, locale: "en", timezoneId: "UTC" });

      test("is a list of aligned rows, and the form has the one main button", async ({ page }) => {
        await openStyled(page, "/#/list-views");
        if (scheme === "dark") await switchToDark(page);
        const menu = await openMenu(page);
        for (const [kind, edges] of Object.entries(await columns(menu))) expect(edges, kind).toHaveLength(1);
        await expect(menu.locator(".ui-list__btn--primary")).toHaveCount(0);
        await expect(menu.locator("[aria-current]")).toHaveCount(1);
        const low = await menu.locator(":scope > div :is(button, summary)").evaluateAll((items) => items.filter((item) => item.getBoundingClientRect().height < 44).map((item) => item.outerHTML));
        expect(low).toEqual([]);
        expect(await settledViolations(page)).toEqual([]);
        await shoot(menu, `menu-${scheme}-${String(width)}`);

        await menu.locator("[data-save-open]").click();
        await menu.locator("[data-view-name]").fill("Evening check");
        await expect(menu.locator(".ui-list__btn--primary")).toHaveCount(1);
        expect(await settledViolations(page)).toEqual([]);
        await shoot(menu, `form-${scheme}-${String(width)}`);
      });
    });
  }
}

test("a resting row hides its actions with a mouse and shows them on hover and on focus", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await openStyled(page, "/#/list-views");
  const menu = await openMenu(page);
  await page.mouse.move(0, 0);
  const row = menu.locator('[data-view-entry="Everything that still waits for an answer"]');
  const remove = row.locator(".ui-views__remove");
  await expect(remove).toHaveCSS("opacity", "0");
  await row.hover();
  await expect(remove).toHaveCSS("opacity", "1");
  await page.mouse.move(0, 0);
  await row.locator("[data-view-apply]").focus();
  await expect(remove).toHaveCSS("opacity", "1");
});

test.describe("on a touch screen", () => {
  test.use({ viewport: { width: 360, height: 900 }, hasTouch: true, isMobile: true });

  test("every action shows without hover, and the Ukrainian texts fit", async ({ page }) => {
    await openStyled(page, "/#/list-views");
    const menu = await openMenu(page);
    for (const remove of await menu.locator(".ui-views__remove").all()) await expect(remove).toHaveCSS("opacity", "1");
    await menu.locator("[data-save-open]").click();
    await menu.locator("[data-view-name]").fill("Вечірня перевірка");
    await toUkrainian(menu);
    expect(await sideways(menu)).toBeLessThanOrEqual(0);
    await shoot(menu, "form-uk-360");
  });
});

test("the toolbar row and the menu's button share one height, which an app sets once on :root", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openStyled(page, "/#/list-views");
  const heights = (): Promise<number[]> =>
    page.locator(".ui-list__toolbar").first().evaluate((bar) => {
      const controls = [...bar.querySelectorAll<HTMLElement>("button, summary, select, input")].filter((element) => element.offsetParent !== null && element.closest("details > :not(summary)") === null);
      return [...new Set(controls.map((element) => Math.round(element.getBoundingClientRect().height)))];
    });
  expect(await heights()).toEqual([40]);
  await page.addStyleTag({ content: ":root { --ui-list-control-h: 3rem; }" });
  expect(await heights()).toEqual([48]);
});

for (const scheme of ["light", "dark"] as const) {
  for (const width of WIDTHS) {
    test(`the list screen with no app CSS, its View menu open, ${scheme}, ${String(width)} px`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/#/full/list");
      await expect(page.locator(".ui-shell h1")).toBeVisible();
      await expect(page.locator(`.v-theme--${scheme}`).first()).toBeAttached();
      await page.addStyleTag({ path: fontPin });
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      const more = page.locator("[data-toolbar-more]");
      if (await more.isVisible()) await more.click();
      await page.locator(".ui-toolbar__menu > summary").click();
      await page.locator("details.ui-views > summary").click();
      await page.locator("[data-save-open]").click();
      await page.locator("[data-view-name]").fill("Morning check");
      await page.getByRole("checkbox", { name: "Pin this view" }).check();
      await page.keyboard.press("Enter");
      await expect(page.locator("[data-view-entry]")).toHaveCount(1);
      await page.mouse.move(0, 0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
      expect(await settledViolations(page)).toEqual([]);
      await expect(page).toHaveScreenshot(`screen-${scheme}-${String(width)}.png`, { animations: "disabled", caret: "hide", maxDiffPixelRatio: 0.01, stylePath: fontPin });
    });
  }
}
