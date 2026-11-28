// Forced colours (Windows contrast themes) in a real browser: backgrounds become Canvas and shadows go, so a selected
// tab, current page or checked segment drawn as a tint would look like the others. Each selected element here must
// paint the system `SelectedItem` colour, and an unselected sibling must not (tests/forcedColors.test.ts checks
// that every such rule has a forced-colors rule; this checks the browser applies it).
import { expect, test, type Page } from "@playwright/test";

import { openStyled } from "./styled";

const CASES = [
  { slug: "tab-bar", selected: '.ui-tabbar__link[aria-current="page"]', other: ".ui-tabbar__link:not([aria-current])" },
  { slug: "tabs", selected: '.ui-tabs__tab[aria-selected="true"]', other: '.ui-tabs__tab[aria-selected="false"]' },
  { slug: "theme", selected: ".ui-choice__segment:has(input:checked)", other: ".ui-choice__segment:not(:has(input:checked))" },
] as const;

/** The computed `SelectedItem` system colour of this page, from a probe that opts out of forced colours. */
async function selectedItem(page: Page): Promise<string> {
  return page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.cssText = "forced-color-adjust: none; background: SelectedItem";
    document.body.append(probe);
    const colour = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return colour;
  });
}

test.describe("forced colours", () => {
  test.use({ forcedColors: "active" });

  for (const { slug, selected, other } of CASES) {
    test(`${slug}: the selected item paints SelectedItem, an unselected one does not`, async ({ page }) => {
      await openStyled(page, `/#/${slug}`);
      expect(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)).toBe(true);
      const want = await selectedItem(page);
      await expect(page.locator(selected).first()).toHaveCSS("background-color", want);
      const otherBg = await page.locator(other).first().evaluate((el) => getComputedStyle(el).backgroundColor);
      expect(otherBg).not.toBe(want);
    });
  }
});
