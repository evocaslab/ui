// A menu that opens inside a docs example must show whole: the example frame used to clip it (Vuetify's card has
// `overflow: hidden`), so the language picker's list ended at the frame's bottom edge (B-261206-docs-examples-clip-popups).
import { expect, test } from "@playwright/test";

import { openStyled } from "./styled";

const PAGES = ["locale", "theme"];
const WIDTHS = [375, 760, 1280];

for (const slug of PAGES) {
  for (const width of WIDTHS) {
    test(`${slug}: every open menu is fully visible in its example frame at ${String(width)} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await openStyled(page, `/#/${slug}`);
      const buttons = page.locator(".example-frame .ui-choice--menu .ui-choice__button");
      const count = await buttons.count();
      expect(count).toBeGreaterThan(0);
      for (let index = 0; index < count; index += 1) {
        await buttons.nth(index).scrollIntoViewIfNeeded();
        await buttons.nth(index).click();
        const menu = page.locator(".ui-choice__menu");
        await expect(menu).toBeVisible();
        await menu.scrollIntoViewIfNeeded();
        const box = await menu.boundingBox();
        expect(box).not.toBeNull();
        if (box === null) continue;
        // The bottom edge's centre must hit the menu itself, not the frame's clip or what follows.
        const hit = await menu.evaluate((element, point) => {
          const top = document.elementFromPoint(point.x, point.y);
          return top !== null && element.contains(top);
        }, { x: box.x + box.width / 2, y: box.y + box.height - 2 });
        expect(hit, `menu ${String(index)} is clipped at its bottom edge`).toBe(true);
        await page.keyboard.press("Escape");
      }
    });
  }
}
