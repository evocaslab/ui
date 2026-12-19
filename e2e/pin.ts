// What makes an element screenshot independent of the machine and of the page around the element.
import { resolve } from "node:path";

import type { Locator, Page } from "@playwright/test";

/** Pin the text font of `visual.css` for the rest of the page's life, not only during the shot, so the element is
 * measured and drawn in one font; then move it to a whole-pixel position. Text added above an element moves it by a
 * fraction of a pixel, which redraws its rows one pixel off and fails the baseline. */
export async function pinForShot(page: Page, target: Locator): Promise<void> {
  await page.addStyleTag({ path: resolve(process.cwd(), "e2e/visual.css") });
  await page.evaluate(() => document.fonts.ready);
  await target.evaluate((element: HTMLElement) => {
    const box = element.getBoundingClientRect();
    const x = box.x + window.scrollX;
    const y = box.y + window.scrollY;
    if (getComputedStyle(element).position === "static") element.style.position = "relative";
    const style = getComputedStyle(element);
    element.style.left = `${String((Number.parseFloat(style.left) || 0) + Math.round(x) - x)}px`;
    element.style.top = `${String((Number.parseFloat(style.top) || 0) + Math.round(y) - y)}px`;
  });
}
