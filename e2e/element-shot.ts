// Element screenshots that do not depend on the page around the element (B-261207-element-shots-depend-on-page-and-font).
// Text added above the element on a demo page moves it by a fraction of a pixel, which re-rasterises its rows and fails
// the 1 % threshold. `snapToPixel` scrolls it into view and shifts it back onto a whole pixel before the shot; the font
// is pinned by `stylePath: fontPin` (the same file as visual.spec.ts).
import { resolve } from "node:path";

import type { Locator } from "@playwright/test";

/** The style file that pins the text font to Liberation Sans ("UiE2E Sans"); pass it as `stylePath`. */
export const fontPin = resolve(process.cwd(), "e2e/visual.css");

/** Put the element's top-left corner on a whole viewport pixel (a transform of less than one pixel). */
export async function snapToPixel(element: Locator): Promise<void> {
  await element.scrollIntoViewIfNeeded();
  await element.evaluate((node) => {
    const target = node as HTMLElement;
    target.style.transform = "";
    const rect = target.getBoundingClientRect();
    const dx = Math.round(rect.left) - rect.left;
    const dy = Math.round(rect.top) - rect.top;
    if (dx !== 0 || dy !== 0) target.style.transform = `translate(${String(dx)}px, ${String(dy)}px)`;
  });
}
