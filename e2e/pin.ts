// What makes an element screenshot independent of the machine and of the page around the element.
import { resolve } from "node:path";

import type { Locator } from "@playwright/test";

/** The pinned text font for an element shot (`stylePath`), as in visual.spec.ts: see visual.css. */
export const fontPin = resolve(process.cwd(), "e2e/visual.css");

/**
 * Move the element to a whole-pixel position in the page (a transform by the fraction), so content above it, such as an
 * extra paragraph in demo/src/DemoPage.vue, does not change how the shot is anti-aliased
 * (B-261207-element-shots-depend-on-page-and-font). The pinned font goes in first and stays on the page, so the element
 * is measured in the same layout as it is drawn.
 */
export async function snapToWholePixel(target: Locator): Promise<void> {
  const page = target.page();
  await page.addStyleTag({ path: fontPin });
  await page.evaluate(() => document.fonts.ready);
  await target.evaluate((element) => {
    const html = element as HTMLElement;
    html.style.transform = "";
    const rect = html.getBoundingClientRect();
    const x = rect.left + window.scrollX;
    const y = rect.top + window.scrollY;
    html.style.transform = `translate(${String(Math.round(x) - x)}px, ${String(Math.round(y) - y)}px)`;
  });
}
