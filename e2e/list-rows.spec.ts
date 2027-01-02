// B-270102-list-rows-layout-and-look: verify hairline rows at 360 and 1280 px in light and dark themes.
// At least 14 one-line rows fit in 900 px, rows have no box border (only a bottom hairline), and on a 360 px phone
// the first record starts within 200 px of the list top.
import { expect, test } from "@playwright/test";

import { openStyled, switchToDark } from "./styled";

for (const scheme of ["light", "dark"] as const) {
  for (const width of [360, 1280] as const) {
    test(`${width} px (${scheme}): hairline rows fit 14 one-line rows in 900 px without box borders`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await openStyled(page, "/#/list-views");
      if (scheme === "dark") await switchToDark(page);

      const list = page.locator(".ui-list").first();
      await expect(list).toBeVisible();

      if (width >= 600) {
        await page.getByRole("button", { name: "Rows", exact: true }).first().click();
      }
      await expect(list).toHaveAttribute("data-layout", "rows");

      const firstRow = list.locator("li.ui-list__line").first();
      await expect(firstRow).toBeVisible();

      const borderWidths = await firstRow.evaluate((el) => {
        const style = getComputedStyle(el);
        return {
          top: Number.parseFloat(style.borderTopWidth),
          right: Number.parseFloat(style.borderRightWidth),
          bottom: Number.parseFloat(style.borderBottomWidth),
          left: Number.parseFloat(style.borderLeftWidth),
        };
      });
      expect(borderWidths.top).toBe(0);
      expect(borderWidths.right).toBe(0);
      expect(borderWidths.left).toBe(0);
      expect(borderWidths.bottom).toBeGreaterThan(0);

      // Measure one-line height cap: at least 14 one-line rows fit in 900 px (900 / 14 = 64.2 px max).
      const oneLineHeight = await firstRow.evaluate((el) => {
        const prev = el.getAttribute("data-lines");
        el.setAttribute("data-lines", "1");
        const h = el.getBoundingClientRect().height;
        if (prev === null) el.removeAttribute("data-lines");
        else el.setAttribute("data-lines", prev);
        return h;
      });
      expect(Math.floor(900 / oneLineHeight)).toBeGreaterThanOrEqual(14);

      if (width === 360) {
        const topOffset = await page.evaluate(() => {
          const toolbar = document.querySelector(".ui-toolbar");
          const row = document.querySelector(".ui-list li.ui-list__line");
          if (toolbar === null || row === null) return 999;
          return row.getBoundingClientRect().top - toolbar.getBoundingClientRect().top;
        });
        expect(topOffset).toBeLessThanOrEqual(200);
      }
    });
  }
}
