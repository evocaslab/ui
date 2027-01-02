// B-270102-brand-kit-is-how-an-app-changes-the-look: one list screen under three brand kits keeps its keys and tab order
// and takes each kit's corners, density and font. Measured in a browser; jsdom has no layout. The pictures are the screen
// under each kit, light and dark.
import { expect, test, type Locator, type Page } from "@playwright/test";

import { fontPin, snapToWholePixel } from "./pin";
import { openStyled, switchToDark } from "./styled";

// Per kit: the toolbar's control height and corner, and the table row's least height (unset: the part's own).
const kits = [
  { id: "amber", height: "40px", corner: "4px", row: 0, font: /^Inter/ },
  { id: "fjord", height: "48px", corner: "12px", row: 56, font: /^Inter/ },
  { id: "plum", height: "44px", corner: "0px", row: 40, font: /^ui-monospace/ },
] as const;

async function open(page: Page, id: string): Promise<Locator> {
  await openStyled(page, "/#/brand-kits");
  await page.getByTestId(`kit-${id}`).check();
  await expect(page.getByTestId("brand-preview")).toHaveAttribute("data-kit", id);
  return page.getByTestId("brand-list");
}

/** The names of what Tab reaches inside the list screen, from its search box. */
async function tabOrder(page: Page, list: Locator): Promise<string[]> {
  await list.getByRole("searchbox").focus();
  const names: string[] = [];
  for (let presses = 0; presses < 60; presses += 1) {
    const name = await list.evaluate((root) => {
      const at = document.activeElement;
      if (at === null || !root.contains(at)) return null;
      const label = at.getAttribute("aria-label") ?? at.closest("label")?.textContent ?? at.textContent;
      return `${at.tagName} ${label.trim()}`;
    });
    if (name === null) return names;
    names.push(name);
    await page.keyboard.press("Tab");
  }
  throw new Error("Tab never left the list screen");
}

test.use({ viewport: { width: 1280, height: 900 }, locale: "en-US" });

test("three kits: the same tab order and the same list keys", async ({ page }) => {
  const orders: string[][] = [];
  for (const kit of kits) {
    const list = await open(page, kit.id);
    orders.push(await tabOrder(page, list));
    await list.locator(".ui-list").focus();
    await page.keyboard.press("j");
    await expect(list.locator(".ui-list__row").first(), kit.id).toBeFocused();
    await page.keyboard.press("x");
    await expect(list.locator(".ui-list__row").first(), kit.id).toHaveAttribute("data-selected", "true");
    await page.keyboard.press("/");
    await expect(list.getByRole("searchbox"), kit.id).toBeFocused();
  }
  expect(orders[0]?.length).toBeGreaterThan(5);
  expect(orders[1]).toEqual(orders[0]);
  expect(orders[2]).toEqual(orders[0]);
});

for (const kit of kits) {
  test(`${kit.id}: the kit's corners, density and font reach the list`, async ({ page }) => {
    const list = await open(page, kit.id);
    const search = list.getByRole("searchbox");
    await expect(search).toHaveCSS("min-height", kit.height);
    await expect(search).toHaveCSS("border-top-left-radius", kit.corner);
    await expect(search).toHaveCSS("font-family", kit.font);
    const row = await list.locator(".ui-list__row").first().boundingBox();
    expect(row?.height ?? 0).toBeGreaterThanOrEqual(kit.row);
  });

  for (const theme of ["light", "dark"] as const) {
    test(`${kit.id}, ${theme}: the list screen matches the baseline`, async ({ page }) => {
      const list = await open(page, kit.id);
      if (theme === "dark") await switchToDark(page);
      await snapToWholePixel(list);
      await expect(list).toHaveScreenshot(`brand-list-${kit.id}-${theme}.png`, {
        animations: "disabled",
        caret: "hide",
        maxDiffPixelRatio: 0.01,
        stylePath: fontPin,
      });
    });
  }
}
