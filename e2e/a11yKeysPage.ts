// Shared helpers of the `e2e/a11y-keys*.spec.ts` files (B-261205-a11y-registry-keys-walk).
import { expect, type Locator, type Page } from "@playwright/test";

import { COVERED } from "./a11yKeys";

export async function open(page: Page, slug: string): Promise<void> {
  await page.goto(`/#/${slug}`);
  await page.reload();
  await expect(page.locator(".v-main")).toBeVisible();
  await page.waitForLoadState("networkidle");
}

/** The title of the test that covers a registry line (`<slug>:<index>`). */
export function idOf(key: string): string {
  const cover = COVERED[key];
  if (cover === undefined || !("e2e" in cover)) throw new Error(`no e2e cover for ${key}`);
  return cover.e2e;
}

/** A demo page's live example (the region named after its source file). */
export function example(page: Page, name: string): Locator {
  return page.getByRole("region", { name: `Example ${name}.vue` });
}

/** Press Tab (or `key`) until `target` has the focus: it is a stop of the tab order after the current one. */
export async function tabTo(page: Page, target: Locator, key: "Tab" | "Shift+Tab" = "Tab"): Promise<void> {
  await expect(target).toBeVisible();
  for (let presses = 0; presses < 80; presses += 1) {
    await page.keyboard.press(key);
    if (await target.evaluate((node) => node === document.activeElement)) return;
  }
  await expect(target).toBeFocused();
}
