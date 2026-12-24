// The list toolbar's labelled zones, one shot each (B-261203-saved-views-panel-v2): the page shot of
// `list-toolbar-parts` clips at 800x560 and shows them together, so a zone that loses its box (Order shares the display
// card and has none of its own), title or spacing is caught here on its own. Desktop width, light and dark.
import { resolve } from "node:path";

import { expect, test } from "@playwright/test";

import { openStyled, switchToDark } from "./styled";

const fontPin = resolve(process.cwd(), "e2e/visual.css");

for (const scheme of ["light", "dark"] as const) {
  test.describe(`toolbar zones, ${scheme}`, () => {
    test.use({ viewport: { width: 1280, height: 900 }, colorScheme: scheme, locale: "en", timezoneId: "UTC" });

    for (const zone of ["find", "views", "order"]) {
      test(`the ${zone} zone matches the baseline`, async ({ page }) => {
        await openStyled(page, "/#/list-toolbar-parts");
        if (scheme === "dark") await switchToDark(page);
        await page.waitForLoadState("networkidle");
        await page.evaluate(async () => document.fonts.ready.then(() => undefined));
        const group = page.locator(`.ui-list__toolbar [data-group="${zone}"]`).first();
        await expect(group).toBeVisible();
        await expect(group).toHaveScreenshot(`toolbar-zone-${zone}-${scheme}.png`, {
          animations: "disabled",
          caret: "hide",
          maxDiffPixelRatio: 0.01,
          stylePath: fontPin,
        });
      });
    }
  });
}
